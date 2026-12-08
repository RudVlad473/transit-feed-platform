# `cluster.fish deploy`. Source this file after state.fish and tunnel.fish; it is not run.
#
# Run from this machine: open the tunnel, create the nonprod cluster on netcup-hsl
# (deploy/k3d/cluster.yaml, set up first by scripts/server/bootstrap.sh) or start it, and write the
# kubeconfig context hsl-nonprod here. Then apply the Strimzi operator and the platform, wait for
# them, register the schema subjects and let Skaffold (skaffold.yaml) build console-server and
# console-client from the working tree on the server's Docker, push them and deploy them. It deploys
# no other service.
# It holds the test-mode lock and refuses, with status 1, while that is taken.
#
# The context must not start with "k3d-": Skaffold takes such a context for a local cluster and
# imports images instead of pushing them.
#
# Tried: no cluster, a running cluster, a stopped one, a held test-mode lock. Not tried: a server
# reboot, a create that fails halfway, a build or a status check that fails.

set -g cluster_context hsl-nonprod

# Write the server's client credentials into this machine's kubeconfig, entry by entry. The fetched
# file names its entries k3d-hsl, which are the local cluster's names here, so it is never merged.
# $scratch receives the client key; the caller empties it.
function _write_nonprod_context --argument-names scratch
    ssh $cluster_host 'k3d kubeconfig get hsl' >$scratch/kubeconfig; or return 1
    set -l server (yq -e '.clusters[0].cluster.server' $scratch/kubeconfig); or return 1
    if test "$server" != https://127.0.0.1:6550
        echo "the server's kubeconfig names $server, not the tunnelled https://127.0.0.1:6550" >&2
        echo "the cluster was created from another config; see deploy/k3d/cluster.yaml" >&2
        return 1
    end
    set -l files ca.crt client.crt client.key
    set -l fields '.clusters[0].cluster."certificate-authority-data"' \
        '.users[0].user."client-certificate-data"' '.users[0].user."client-key-data"'
    for position in 1 2 3
        yq -e $fields[$position] $scratch/kubeconfig | base64 -d >$scratch/$files[$position]
        set -l result $pipestatus
        if test "$result" != "0 0"
            echo "could not read $files[$position] from the server's kubeconfig" >&2
            return 1
        end
    end
    kubectl config set-cluster $cluster_context --server=$server \
        --certificate-authority=$scratch/ca.crt --embed-certs=true; or return 1
    kubectl config set-credentials $cluster_context --client-certificate=$scratch/client.crt \
        --client-key=$scratch/client.key --embed-certs=true; or return 1
    kubectl config set-context $cluster_context --cluster=$cluster_context --user=$cluster_context
end

function cluster_deploy
    # fish cannot hold a lock itself, so the run restarts under flock.
    if not set -q HSL_DEPLOY_HOLDS_TEST_MODE_LOCK
        set -lx HSL_DEPLOY_HOLDS_TEST_MODE_LOCK 1
        run_holding_test_mode_lock $cluster_cli deploy
        exit $status
    end

    set -l namespace hsl-platform
    set -l started (date +%s)
    for part in stages registry_subjects
        source (status dirname)/../deploy/$part.fish; or exit 1
    end
    set -g stage_total 9

    stage 1 "preflight"
    require_tools kubectl kustomize skaffold docker uv yq ssh curl ss trash-put
    ssh -o BatchMode=yes $cluster_host true; or begin
        echo "cannot log in to $cluster_host with a key; check ~/.ssh/config" >&2
        exit 1
    end

    stage 2 "tunnel"
    tunnel_open; or exit 1

    stage 3 "nonprod cluster hsl on $cluster_host"
    ssh $cluster_host 'install -d -m 0700 /root/hsl && cat >/root/hsl/cluster.yaml' <deploy/k3d/cluster.yaml
    or exit 1
    if ssh $cluster_host 'k3d cluster list hsl' >/dev/null 2>&1
        echo "      the cluster exists"
    else
        ssh $cluster_host 'k3d cluster create --config /root/hsl/cluster.yaml'; or exit 1
    end
    # k3d caps the memory but leaves as much swap again. Checked on every run, so a run that stopped
    # right after the create is repaired by the next one.
    set -l limits (ssh $cluster_host "docker inspect -f '{{.HostConfig.Memory}} {{.HostConfig.MemorySwap}}' k3d-hsl-server-0")
    or exit 1
    if test "$limits" != "6442450944 6442450944"
        ssh $cluster_host 'docker update --memory 6g --memory-swap 6g k3d-hsl-server-0'; or exit 1
    end
    set -l balancer (ssh $cluster_host "docker inspect -f '{{.State.Status}}' k3d-hsl-serverlb")
    or exit 1
    if test "$balancer" != running
        ssh $cluster_host 'k3d cluster start hsl'; or exit 1
    end
    set -l scratch (mktemp -d); or exit 1
    _write_nonprod_context $scratch
    set -l written $status
    # Emptied before the move: the trash is never emptied by itself, and these held the client key.
    for file in $scratch/*
        echo -n >$file
    end
    trash-put $scratch; or exit 1
    test $written -eq 0; or exit 1
    kubectl --context $cluster_context wait --for=condition=Ready node --all --timeout=120s; or exit 1

    stage 4 "Strimzi operator"
    kustomize build deploy/overlays/local/1-operators | kubectl --context $cluster_context apply --server-side --force-conflicts -f -
    set -l stage $pipestatus
    if test "$stage" != "0 0"
        echo "operator stage failed (kustomize, kubectl exit codes: $stage)" >&2
        exit 1
    end
    for crd in kafkas kafkanodepools kafkatopics
        kubectl --context $cluster_context wait --for=condition=Established crd/$crd.kafka.strimzi.io --timeout=120s; or exit 1
    end
    wait_or_dump $namespace kubectl --context $cluster_context -n $namespace rollout status deploy/strimzi-cluster-operator --timeout=300s

    stage 5 "platform"
    kustomize build deploy/overlays/local/2-platform | kubectl --context $cluster_context apply --server-side --force-conflicts -f -
    set stage $pipestatus
    if test "$stage" != "0 0"
        echo "platform stage failed (kustomize, kubectl exit codes: $stage)" >&2
        exit 1
    end

    stage 6 "waiting for Kafka, the Schema Registry, Prometheus and Fluent Bit"
    wait_or_dump $namespace kubectl --context $cluster_context -n $namespace wait kafka/hsl --for=condition=Ready --timeout=900s
    wait_or_dump $namespace kubectl --context $cluster_context -n $namespace wait kafkatopic/hfp.vehicle-position.v1 kafkatopic/hfp.vehicle-position.clean.v1 kafkatopic/hfp.stop-event.v1 --for=condition=Ready --timeout=300s
    # After a stop and start the two waits above return at once on the Ready status Kafka had before the
    # stop, so this rollout, whose init container waits for Kafka, has to cover the whole Kafka restart:
    # it gets the same 900 s as the Kafka wait (a restart took over 5 minutes, which 300 s failed).
    wait_or_dump $namespace kubectl --context $cluster_context -n $namespace rollout status deploy/schema-registry --timeout=900s
    wait_or_dump $namespace kubectl --context $cluster_context -n $namespace rollout status statefulset/prometheus --timeout=300s
    wait_or_dump $namespace kubectl --context $cluster_context -n $namespace rollout status daemonset/fluent-bit --timeout=300s

    stage 7 "schema registry subjects"
    register_subjects $namespace; or begin
        echo "schema registry stage failed" >&2
        exit 1
    end

    stage 8 "services: build on $cluster_host, push, deploy"
    # DOCKER_HOST on this command only: everything else on this machine keeps its own Docker.
    env DOCKER_HOST=ssh://$cluster_host skaffold run --kube-context $cluster_context --label skaffold.dev/run-id=nonprod
    or begin
        echo "services stage failed (skaffold run)" >&2
        exit 1
    end

    stage 9 "state"
    kubectl --context $cluster_context get node; or exit 1
    kubectl --context $cluster_context -n $namespace get pods; or exit 1
    finish_stages
    echo "deployed in "(math (date +%s) - $started)" s"
    echo "console: http://127.0.0.1:18473"
end
