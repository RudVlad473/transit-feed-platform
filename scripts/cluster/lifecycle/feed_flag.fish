# The flag `live-feed` of the flag service on nonprod, read and seeded through the API server's service
# proxy (Flipt has no port outside the cluster). Source this file after state.fish; it is not run. It
# needs the tunnel, which the caller opens first.
#
# Tried against nonprod: a deploy with no flag yet (created, off), a deploy with the flag on (left as it
# is), a read of `off` and one of `on`. Not tried: a seed that the flag service refuses.

set -g cluster_flag_api /api/v1/namespaces/$cluster_namespace/services/flipt:8080/proxy/api/v2/environments/default/namespaces/default/resources
set -g cluster_flag_seed (path resolve (status dirname)/../../../deploy/base/flipt/live-feed-flag.json)

# Print `on` or `off`; return 1, printing neither, when the flag cannot be read or holds no value.
function read_live_feed_flag
    set -l answer (timeout 30 kubectl --context $cluster_context get --raw $cluster_flag_api/flipt.core.Flag/live-feed)
    or return 1
    set -l enabled (printf '%s\n' $answer | yq -p json '.resource.payload.enabled')
    or return 1
    switch "$enabled"
        case true
            echo on
        case false
            echo off
        case '*'
            echo "the flag service answered no value for live-feed" >&2
            return 1
    end
end

# Create the flag, off, only when the flag service says it has none. An existing flag is never written,
# so a deploy keeps it where a person left it (D-08).
function seed_live_feed_flag
    set -l refusal (timeout 30 kubectl --context $cluster_context get --raw $cluster_flag_api/flipt.core.Flag/live-feed 2>&1 >/dev/null)
    if test $status -eq 0
        echo "      live-feed exists and is left as it is"
        return 0
    end
    if not string match -q '*(NotFound)*' -- $refusal
        echo "could not read the flag live-feed:" >&2
        printf '%s\n' $refusal >&2
        return 1
    end
    timeout 30 kubectl --context $cluster_context create --raw $cluster_flag_api -f $cluster_flag_seed >/dev/null
    or return 1
    echo "      live-feed created, off"
end
