# A k3d cluster on the server: create it, cap its node's memory and write this machine's kubeconfig
# context for it. Each function takes the cluster's name and its config file (deploy/k3d/), so
# nonprod's deploy and prod's bootstrap share them. Source this file after tunnel.fish, which names
# $cluster_host; it is not run.
#
# Tried with hsl-prod: a create, a second run over the running cluster. Not tried: a create that
# fails halfway, a config whose server URL does not match, a size in m.

# Create the cluster when the server has none of that name. Usage: ensure_k3d_cluster <name> <config>
function ensure_k3d_cluster --argument-names name config
    set -l remote /root/hsl/(path basename $config)
    ssh $cluster_host "install -d -m 0700 /root/hsl && cat >$remote" <$config; or return 1
    if ssh $cluster_host "k3d cluster list $name" >/dev/null 2>&1
        echo "      the cluster exists"
        return 0
    end
    ssh $cluster_host "k3d cluster create --config $remote"
end

# k3d caps the node's memory but leaves as much swap again, and the kubelet caps the pods at the size
# in the meminfo file k3d wrote at the create, which `docker update` leaves alone. Both are checked on
# every run, so a run that stopped right after the create is repaired by the next one. The cluster is
# left started. Usage: cap_k3d_node_memory <name> <config>
function cap_k3d_node_memory --argument-names name config
    set -l size (yq -r '.options.runtime.serversMemory' $config); or return 1
    set -l parts (string match -r '^([1-9][0-9]*)([gm])$' -- "$size")
    if test (count $parts) -ne 3
        echo "$config: options.runtime.serversMemory is '$size', not <n>g or <n>m" >&2
        return 1
    end
    set -l unit 1048576
    test $parts[3] = g; and set unit 1073741824
    set -l bytes (math "$parts[2] * $unit")
    # k3d 5.9.0 writes the bytes divided by 1000, rounded down (pkg/util/infofaker.go).
    set -l total "MemTotal: "(math --scale=0 "$bytes / 1000")" kB"

    set -l node k3d-$name-server-0
    set -l limits (ssh $cluster_host "docker inspect -f '{{.HostConfig.Memory}} {{.HostConfig.MemorySwap}}' $node")
    or return 1
    if test "$limits" != "$bytes $bytes"
        ssh $cluster_host "docker update --memory $bytes --memory-swap $bytes $node"; or return 1
    end
    # Stopped before the write, so a failed run is retried; the start below brings the cluster back.
    set -l meminfo /root/.config/k3d/.$node/meminfo
    set -l seen (ssh $cluster_host "head -n 1 $meminfo")
    or return 1
    if test "$seen" != "$total"
        echo "      the node's meminfo says '$seen': writing '$total'"
        ssh $cluster_host "k3d cluster stop $name && printf '$total\nSwapTotal: 0 kB' >$meminfo"
        or return 1
    end
    set -l balancer (ssh $cluster_host "docker inspect -f '{{.State.Status}}' k3d-$name-serverlb")
    or return 1
    if test "$balancer" != running
        ssh $cluster_host "k3d cluster start $name"; or return 1
    end
    echo "      node memory capped at $size ($total)"
end

# Write the server's client credentials into this machine's kubeconfig as <context>, entry by entry.
# The fetched file names its entries k3d-<name>, so it is never merged.
# Usage: write_k3d_context <name> <config> <context>
function write_k3d_context --argument-names name config context
    set -l scratch (mktemp -d); or return 1
    _embed_k3d_credentials $name $config $context $scratch
    set -l written $status
    # Emptied before the move: the trash is never emptied by itself, and these held the client key.
    for file in $scratch/*
        echo -n >$file
    end
    trash-put $scratch; or return 1
    return $written
end

# $scratch receives the client key; the caller empties it.
function _embed_k3d_credentials --argument-names name config context scratch
    set -l api (yq -e -r '.kubeAPI.hostIP + ":" + .kubeAPI.hostPort' $config); or return 1
    ssh $cluster_host "k3d kubeconfig get $name" >$scratch/kubeconfig; or return 1
    set -l server (yq -e '.clusters[0].cluster.server' $scratch/kubeconfig); or return 1
    if test "$server" != https://$api
        echo "the server's kubeconfig names $server, not the tunnelled https://$api" >&2
        echo "the cluster was created from another config; see $config" >&2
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
    kubectl config set-cluster $context --server=$server \
        --certificate-authority=$scratch/ca.crt --embed-certs=true; or return 1
    kubectl config set-credentials $context --client-certificate=$scratch/client.crt \
        --client-key=$scratch/client.key --embed-certs=true; or return 1
    kubectl config set-context $context --cluster=$context --user=$context
end
