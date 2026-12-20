# The readings of the running nonprod cluster: `cluster.fish status`, `metric <query>` and `stream
# <seconds>`. Source this file after state.fish and tunnel.fish; it is not run.
#
# A reading only reads, and takes no cluster lock, so it works while a deploy or a test run holds the
# lock and while the cluster is unhealthy. It needs the tunnel, which the entry point opens first.

# Every pod with its readiness, restarts and UID. A pod being deleted still reads Running; DELETED names it.
function cluster_status
    timeout 30 kubectl --context $cluster_context get pods -A -o custom-columns='NAMESPACE:.metadata.namespace,POD:.metadata.name,UID:.metadata.uid,READY:.status.containerStatuses[*].ready,RESTARTS:.status.containerStatuses[*].restartCount,PHASE:.status.phase,DELETED:.metadata.deletionTimestamp'; or return 1
end

# One Prometheus instant query, through the API server's service proxy (Prometheus has no Service outside
# the cluster). Prints one `{label="value",...} value` line per series; status 1 when Prometheus refuses
# the query or it matches no series.
function cluster_metric --argument-names query
    set -l encoded (string escape --style=url -- $query)
    set -l body (timeout 30 kubectl --context $cluster_context get --raw "/api/v1/namespaces/$cluster_namespace/services/prometheus:http/proxy/api/v1/query?query=$encoded"); or return 1
    set -l series (printf '%s' $body | yq -p json '.data.result[] | "{" + ((.metric | to_entries | map(.key + "=\"" + .value + "\"") | join(",")) // "") + "} " + .value[1]'); or return 1
    if test (count $series) -eq 0
        echo "no series for the query: $query" >&2
        return 1
    end
    printf '%s\n' $series
end

# The console's live stream for the given number of seconds, each line cut short. Status 1 when no
# event arrived.
function cluster_stream --argument-names seconds
    set -l events 0
    curl -sN --max-time $seconds $cluster_stream_url | while read -l line
        string sub --length 300 -- $line
        string match -qr '^event:' -- $line; and set events (math $events + 1)
    end
    if test $events -eq 0
        echo "no event from $cluster_stream_url in $seconds s" >&2
        return 1
    end
end
