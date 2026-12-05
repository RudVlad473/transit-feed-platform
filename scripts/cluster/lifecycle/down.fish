# `cluster.fish down`: stop the k3d cluster hsl without removing it; `up` starts it again. Source
# this file after state.fish; it is not run.
#
# The volume claims (PVCs) survive. The Kafka topic may not: it was seen emptied once after a stop
# and start, cause not confirmed. Safe to run twice: a cluster that is already stopped, or was never
# created, is reported and the status is 0. To remove the cluster, run `k3d cluster delete hsl`.
#
# A paused cluster is unpaused before it is stopped, and the hold of `open` is removed. It holds the
# users lock, exclusively, for the whole run. While `run` or `up` holds that lock it refuses with
# status 1 and changes nothing, the hold included; one started during the stop waits for it. `open`
# takes no users lock, so it is not covered. Tested from a pause of minutes, before the lock was
# added; the refusal was tested with a `run` going, a stop under the lock was not. Not tested: pauses
# of hours, Windows sleep, a reboot.

function cluster_down
    # fish cannot hold a lock itself, so the run happens in a second fish under flock; 75 is flock's
    # own status for "the users lock is taken". -o keeps the lock out of children.
    if not set -q HSL_DOWN_HOLDS_USERS_LOCK
        set -lx HSL_DOWN_HOLDS_USERS_LOCK 1
        flock -n -x -E 75 -o $cluster_users_lock fish $cluster_cli down
        set -l result $status
        if test $result -eq 75
            echo "in use: cluster hsl is not stopped while another command uses it" >&2
            exit 1
        end
        exit $result
    end

    remove_hold; or exit 1

    if not k3d cluster list hsl >/dev/null 2>&1
        echo "cluster hsl does not exist, nothing to stop"
        return 0
    end

    # A paused load balancer is not "running", so unpause before the test below.
    set -l state (cluster_state); or exit 1
    if contains -- $state paused mixed
        open_nodes; or exit 1
    end

    # Quoted: a missing container prints nothing, and an unquoted empty substitution leaves `test`
    # one argument short. No test pins this fix (plan 01-19): the state it needs is a cluster named
    # hsl whose load balancer container is gone, and this file names hsl on every line, so a test
    # would have to destroy the running cluster, while a stub of docker or k3d would test the stub.
    # What it would take is the cluster name as a parameter of both cluster commands, then a real
    # test that creates a throwaway cluster with `k3d cluster create <name> --no-lb`.
    set -l balancer_state (docker inspect -f '{{.State.Status}}' k3d-hsl-serverlb 2>/dev/null)
    if test "$balancer_state" != running
        echo "cluster hsl is already stopped"
        return 0
    end

    k3d cluster stop hsl; or exit 1
    echo "cluster hsl stopped; start it again with cluster.fish up"
end
