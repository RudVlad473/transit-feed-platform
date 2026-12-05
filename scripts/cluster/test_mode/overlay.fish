# Switch the ingest to the test broker and back (deploy/overlays/test). Source this file; it is not
# run. The cluster must be open, kubectl and kustomize on PATH and the working directory the
# repository root. The overlays are rendered from the working tree. The functions' output goes to
# stderr, so a caller's stdout stays its command's.

set -g test_mode_script (status filename)
set -g test_mode_kubectl kubectl --context k3d-hsl -n hsl-platform
set -g test_mode_warmup_limit 60

source (status dirname)/../lifecycle/state.fish; or return 1

function apply_test_overlay
    kustomize build deploy/overlays/test | kubectl --context k3d-hsl apply --server-side --force-conflicts -f - >&2
    set -l stages $pipestatus
    if test "$stages" != "0 0"
        echo "applying the test overlay failed (kustomize, kubectl exit codes: $stages)" >&2
        return 1
    end
    $test_mode_kubectl rollout status deploy/mosquitto deploy/hfp-feed-ingest --timeout=180s >&2
end

# An ingest image that does not know TEST_ENVIRONMENT ignores it, stays on HSL's broker and logs no
# broker_selected line, so a missing line refuses test mode too.
function ingest_names_test_broker
    set -l lines ($test_mode_kubectl logs deploy/hfp-feed-ingest); or return 1
    if not string match -q '*"event": "broker_selected", "host": "mosquitto", *"test_environment": "true"*' -- $lines
        echo "the ingest's log does not name the test broker" >&2
        return 1
    end
end

# Readiness does not prove the subscription exists, so publish until a report reaches the event log.
function wait_for_test_ingest
    set -l deadline (math (date +%s) + $test_mode_warmup_limit)
    set -l first
    while test (date +%s) -lt $deadline
        set -l offset (_cluster_end_offset)
        if test -n "$offset"
            if test -z "$first"
                set first $offset
            else if test $offset -gt $first
                echo "the test ingest records (end offset $first -> $offset)" >&2
                return 0
            end
            publish_test_warmup >&2
        end
        sleep 2
    end
    echo "no warm-up report reached $cluster_topic in $test_mode_warmup_limit s" >&2
    return 1
end

# apply does not prune, so the broker is deleted by what its base renders. `delete -k` of the test
# overlay would take the ingest and console-server with it.
function delete_test_broker
    kustomize build deploy/base/mosquitto | $test_mode_kubectl delete --ignore-not-found -f - >&2
    set -l stages $pipestatus
    if test "$stages" != "0 0"
        echo "deleting the test broker failed (kustomize, kubectl exit codes: $stages)" >&2
        return 1
    end
end

function restore_real_overlay
    kustomize build deploy/overlays/local/3-services | kubectl --context k3d-hsl apply --server-side --force-conflicts -f - >&2
    set -l stages $pipestatus
    if test "$stages" != "0 0"
        echo "applying 3-services failed (kustomize, kubectl exit codes: $stages)" >&2
        return 1
    end
    delete_test_broker; or return 1
    $test_mode_kubectl rollout status deploy/hfp-feed-ingest --timeout=180s >&2; or return 1
    wait_healthy >&2
end

# restore_real_overlay in a session of its own, so an INT or TERM to the caller's process group does
# not abort it.
function restore_in_own_session
    setsid --wait fish --no-config -c 'source $argv[1]; and restore_real_overlay' $test_mode_script
end
