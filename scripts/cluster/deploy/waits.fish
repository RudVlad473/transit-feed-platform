# Waiting for the cluster's workloads in a deploy, with a diagnosis when a wait fails. Source this
# file; it is not run.

# Run a kubectl wait; when it fails, print what a reader needs to see why (pods, warning events and
# the logs of every pod that is not ready) before exiting, so a timeout is a diagnosis, not just
# "timed out waiting". Usage: wait_or_dump <namespace> kubectl ... (the command, to run as given).
# The caller sets $cluster_context, the kubeconfig context the dump reads.
function wait_or_dump
    set -l namespace $argv[1]
    set -l command $argv[2..-1]
    echo "      waiting: "(string replace -r "^kubectl --context $cluster_context (-n \S+ )?" '' -- "$command")
    $command; and return 0
    echo "--- wait failed: $command" >&2
    kubectl --context $cluster_context -n $namespace get pods -o wide >&2
    kubectl --context $cluster_context -n $namespace get events --field-selector type=Warning --sort-by=.lastTimestamp >&2
    for pod in (kubectl --context $cluster_context -n $namespace get pods --no-headers | string match -rv '\s1/1\s+Running' | string replace -r '\s.*' '')
        echo "--- logs: $pod" >&2
        kubectl --context $cluster_context -n $namespace logs $pod --all-containers --tail=30 >&2
    end
    exit 1
end
