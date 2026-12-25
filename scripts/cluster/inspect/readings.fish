# The readings of a running cluster, for cluster.fish (nonprod) and prod.fish (prod). Source this file
# after state.fish and tunnel.fish; it is not run.
#
# A reading only reads, and takes no cluster lock, so it works while a deploy or a test run holds the
# lock and while the cluster is unhealthy. It needs the tunnel, which the entry point opens first.
#
# The kubeconfig context that names the cluster is passed unquoted to kubectl: a missing one then
# fails, where an empty string would read whichever context is current (tried 2026-12-24, and no test
# holds it: it is kubectl's behaviour, and a wrong reading shows the other cluster's names).

# Every pod with its readiness, restarts and UID. A pod being deleted still reads Running; DELETED names it.
# Usage: cluster_status <context>
function cluster_status --argument-names context
    timeout 30 kubectl --context $context get pods -A -o custom-columns='NAMESPACE:.metadata.namespace,POD:.metadata.name,UID:.metadata.uid,READY:.status.containerStatuses[*].ready,RESTARTS:.status.containerStatuses[*].restartCount,PHASE:.status.phase,DELETED:.metadata.deletionTimestamp'; or return 1
end

# The release Flux pulled and how far each stage got, in kubectl's own columns: STATUS holds the revision,
# and the reason when a stage fails. Only prod has Flux.
# Usage: cluster_release <context>
function cluster_release --argument-names context
    timeout 30 kubectl --context $context -n flux-system get ocirepositories.source.toolkit.fluxcd.io,kustomizations.kustomize.toolkit.fluxcd.io; or return 1
end

# One Prometheus instant query, through the API server's service proxy (Prometheus has no Service outside
# the cluster), evaluated at the time when one is given, else now. Prints one `{label="value",...} value`
# line per series; status 1 when Prometheus refuses the query or it matches no series.
# Usage: cluster_metric <context> <query> [time], the time in a form the caller has checked
function cluster_metric --argument-names context query time
    set -l request "query=$(string escape --style=url -- $query)"
    set -l no_series "no series for the query: $query"
    if set -q argv[3]
        set request "$request&time=$(string escape --style=url -- $time)"
        set no_series "no series at $time for the query: $query"
    end
    set -l body (timeout 30 kubectl --context $context get --raw "/api/v1/namespaces/$cluster_namespace/services/prometheus:http/proxy/api/v1/query?$request"); or return 1
    set -l series (printf '%s' $body | yq -p json '.data.result[] | "{" + ((.metric | to_entries | map(.key + "=\"" + .value + "\"") | join(",")) // "") + "} " + .value[1]'); or return 1
    if test (count $series) -eq 0
        echo $no_series >&2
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
