# `prod.fish bootstrap`. Source this file after state.fish, tunnel.fish, k3d_cluster.fish,
# history_store.fish and front_proxy.fish; it is not run.
#
# Run from this machine: open the tunnel, create the prod cluster hsl-prod on netcup-hsl
# (deploy/k3d/cluster-prod.yaml, set up first by scripts/server/bootstrap.sh) or start it, write the
# kubeconfig context hsl-prod here, make or repair the server's front proxy on ports 80 and 443 and
# its three networks (front_proxy.fish), make the namespace hsl-platform and the history store's keys
# in it,
# and install Flux (deploy/overlays/prod/0-flux), which from then on applies the releases on ghcr.io.
# Each step reads the current state and changes only what differs, so it is safe to run again. It holds the cluster lock, since it touches the server nonprod shares, and
# refuses, with status 1, while that is taken.
#
# The API server refuses an OCIRepository or a Kustomization until its CustomResourceDefinition is
# Established, so on an empty cluster one apply of the whole stage fails: the definitions go first.
# Once the Kustomization `release` is Ready, Flux keeps its own install from the release and this
# applies nothing of it, because the next release would overwrite a file from the working tree.
#
# Tried: no cluster, a second run over the cluster and Flux it made, before any release was pulled,
# a held cluster lock, and a run over a Ready `release`, which made the history keys in the namespace
# a release had made. Not tried: a stopped cluster, a server reboot, a namespace it has to make.

function prod_bootstrap
    # fish cannot hold a lock itself, so the run restarts under flock.
    if not set -q HSL_BOOTSTRAP_HOLDS_CLUSTER_LOCK
        set -lx HSL_BOOTSTRAP_HOLDS_CLUSTER_LOCK 1
        run_holding_cluster_lock $prod_cli bootstrap
        exit $status
    end

    set -l config deploy/k3d/cluster-prod.yaml
    set -l started (date +%s)
    source (status dirname)/../deploy/stages.fish; or exit 1
    set -g stage_total 6

    stage 1 "preflight"
    require_tools kubectl kustomize yq ssh ss openssl curl trash-put
    ssh -o BatchMode=yes $cluster_host true; or begin
        echo "cannot log in to $cluster_host with a key; check ~/.ssh/config" >&2
        exit 1
    end

    stage 2 "tunnel"
    tunnel_open; or exit 1

    stage 3 "prod cluster hsl-prod on $cluster_host"
    ensure_k3d_cluster hsl-prod $config; or exit 1
    cap_k3d_node_memory hsl-prod $config; or exit 1
    write_k3d_context hsl-prod $config $prod_context; or exit 1
    kubectl --context $prod_context wait --for=condition=Ready node --all --timeout=120s; or exit 1

    # After the cluster: each node joins its front network here.
    stage 4 "front proxy"
    ensure_front_proxy; or begin
        echo "front proxy stage failed" >&2
        exit 1
    end

    # Before Flux: the platform release holds the history store, whose pod reads the keys.
    stage 5 "history keys"
    create_prod_history_keys; or begin
        echo "could not create the Secret seaweedfs-credentials" >&2
        exit 1
    end

    stage 6 "Flux"
    install_flux; or exit 1

    finish_stages
    echo "bootstrapped in "(math (date +%s) - $started)" s"
end

# The release holds the namespace too, but the keys cannot wait for it.
function create_prod_history_keys
    set -l prod kubectl --context $prod_context
    set -l namespace ($prod get namespace $cluster_namespace --ignore-not-found -o name); or return 1
    if test -z "$namespace"
        $prod create namespace $cluster_namespace; or return 1
    end
    create_history_credentials $prod_context $cluster_namespace
end

function install_flux
    set -l prod kubectl --context $prod_context
    set -l crd ($prod get crd kustomizations.kustomize.toolkit.fluxcd.io --ignore-not-found -o name); or return 1
    set -l ready
    if test -n "$crd"
        set ready ($prod -n flux-system get kustomizations.kustomize.toolkit.fluxcd.io release \
            --ignore-not-found -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}')
        or return 1
    end

    if test "$ready" = True
        echo "      the Kustomization release is Ready, so Flux keeps its install from the release: nothing applied"
    else
        set -l render (kustomize build deploy/overlays/prod/0-flux); or return 1
        set -l names (printf '%s\n' $render | yq -N -r 'select(.kind == "CustomResourceDefinition") | .metadata.name')
        or return 1
        if test (count $names) -eq 0
            echo "deploy/overlays/prod/0-flux renders no CustomResourceDefinition" >&2
            return 1
        end
        # --force-conflicts: once a release has been applied, Flux's field manager owns these objects,
        # and a repair has to override it.
        echo "      applying "(count $names)" CustomResourceDefinitions"
        printf '%s\n' $render | yq 'select(.kind == "CustomResourceDefinition")' |
            $prod apply --server-side --force-conflicts -f -
        set -l result $pipestatus
        if test "$result" != "0 0 0"
            echo "applying the CustomResourceDefinitions failed (printf, yq, kubectl exit codes: $result)" >&2
            return 1
        end
        echo "      waiting until each is Established"
        for name in $names
            $prod wait --for=condition=Established crd/$name --timeout=60s; or return 1
        end
        echo "      applying the whole stage"
        printf '%s\n' $render | $prod apply --server-side --force-conflicts -f -
        set result $pipestatus
        if test "$result" != "0 0"
            echo "applying the Flux stage failed (printf, kubectl exit codes: $result)" >&2
            return 1
        end
    end

    for controller in source-controller kustomize-controller
        $prod -n flux-system rollout status deploy/$controller --timeout=300s; or begin
            echo "look at: kubectl --context $prod_context -n flux-system get pods, then bootstrap again" >&2
            return 1
        end
    end
end
