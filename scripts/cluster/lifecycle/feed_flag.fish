# The flag `live-feed` of the flag service on nonprod, read, seeded and written through the API server's
# service proxy (Flipt has no port outside the cluster), and the check that the ingest reads the broker
# the flag asks for. Source this file after state.fish; it is not run. It needs the tunnel, which the
# caller opens first. Only `cluster.fish live-feed` writes an existing flag: a deploy never does (D-08 of
# Phase 5).
#
# Tried against nonprod: a deploy with no flag yet (created, off), a deploy with the flag on (left as it
# is), a read of `off` and one of `on`, a write of `off` over `off`. Not tried: a seed that the flag
# service refuses, a write of `on`.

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

# Print the seed, on one line, with the flag set as asked: the body of a write. `off` is set too, so a
# later edit of the seed cannot make a write of `off` turn the feed on. Usage:
# print_live_feed_flag <on|off>
function print_live_feed_flag --argument-names value
    set -l enabled
    switch "$value"
        case on
            set enabled true
        case off
            set enabled false
        case '*'
            echo "print_live_feed_flag takes on or off, not '$value'" >&2
            return 1
    end
    yq -p json -o json -I 0 ".payload.enabled = $enabled" $cluster_flag_seed
end

# Usage: write_live_feed_flag <on|off>
function write_live_feed_flag --argument-names value
    set -l body (print_live_feed_flag $value); or return 1
    printf '%s\n' $body | timeout 30 kubectl --context $cluster_context replace --raw $cluster_flag_api -f - >/dev/null
end

# The ingest logs a broker_selected line at the start and at each switch, so only the newest one says
# which broker it reads now. An image that does not know TEST_ENVIRONMENT ignores it, stays on HSL's
# broker and logs no such line, so a missing line fails too. Usage: ingest_names_broker <on|off>,
# the value of the flag `live-feed`.
function ingest_names_broker --argument-names flag
    set -l lines (kubectl --context $cluster_context -n $cluster_namespace logs deploy/hfp-feed-ingest); or return 1
    # `count` first, so an empty log never leaves `string match` without an operand, where it can
    # read standard input instead.
    set -l selected
    count $lines >/dev/null; and set selected (string match -- '*"event": "broker_selected"*' $lines)
    set -l pattern '*"event": "broker_selected", "host": "mosquitto", *"test_environment": "true"*'
    test $flag = on; and set pattern '*"event": "broker_selected", "host": "mqtt.hsl.fi", *'
    if not string match -q -- $pattern "$selected[-1]"
        echo "live-feed is $flag, and the ingest's newest broker_selected line does not name that broker: $selected[-1]" >&2
        return 1
    end
    echo "      live-feed is $flag: $selected[-1]"
end
