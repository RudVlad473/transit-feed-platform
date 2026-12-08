# Stage banners of a deploy, so a run read from a task pane says which stage it is in and which one
# was slow. Source this file; it is not run. `stage <n> <name>` closes the previous stage with its
# duration and opens the next with the clock; `finish_stages` closes the last one and prints every
# duration. The total in the banner is $stage_total, which the caller sets.

# Globals, because the functions run in their own scope.
set -g stage_names
set -g stage_seconds
set -g stage_started (date +%s)
set -g stage_open 0

function stage
    set -l now (date +%s)
    if test $stage_open -eq 1
        set -a stage_seconds (math $now - $stage_started)
        echo "      done in $stage_seconds[-1] s"
    end
    set -g stage_open 1
    set -g stage_started $now
    set -a stage_names $argv[2]
    echo ""
    echo "[$argv[1]/$stage_total] $argv[2]  ("(date +%H:%M:%S)")"
end

function finish_stages
    set -l now (date +%s)
    set -a stage_seconds (math $now - $stage_started)
    set -g stage_open 0
    echo "      done in $stage_seconds[-1] s"
    echo ""
    echo "stage durations:"
    for position in (seq (count $stage_names))
        printf '  %3s s  %s\n' $stage_seconds[$position] $stage_names[$position]
    end
end

# Run a kubectl wait; when it fails, print what a reader needs to see why (pods, warning events and
# the logs of every pod that is not ready) before exiting, so a timeout is a diagnosis, not just
# "timed out waiting". Usage: wait_or_dump <namespace> kubectl ... (the command, to run as given).
# The caller sets $cluster_context, the kubeconfig context the dump reads.
function wait_or_dump
    set -l ns $argv[1]
    set -l cmd $argv[2..-1]
    echo "      waiting: "(string replace -r "^kubectl --context $cluster_context (-n \S+ )?" '' -- "$cmd")
    $cmd; and return 0
    echo "--- wait failed: $cmd" >&2
    kubectl --context $cluster_context -n $ns get pods -o wide >&2
    kubectl --context $cluster_context -n $ns get events --field-selector type=Warning --sort-by=.lastTimestamp >&2
    for pod in (kubectl --context $cluster_context -n $ns get pods --no-headers | string match -rv '\s1/1\s+Running' | string replace -r '\s.*' '')
        echo "--- logs: $pod" >&2
        kubectl --context $cluster_context -n $ns logs $pod --all-containers --tail=30 >&2
    end
    exit 1
end
