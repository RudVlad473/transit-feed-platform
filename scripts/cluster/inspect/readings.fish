# The readings of the running nonprod cluster: `cluster.fish status`. Source this file after state.fish
# and tunnel.fish; it is not run.
#
# A reading only reads: `kubectl get` and nothing that writes, and it takes no cluster lock, so it works
# while a deploy or a test run holds the lock and while the cluster is unhealthy. It needs the tunnel,
# which the entry point opens first.
#
# Tried first: `kubectl get pods -A` with custom columns lists the pods, their readiness and their
# restarts, and is what the readings below read; it keeps nothing between two calls. The comparison with
# the previous reading is the only part kubectl does not do, so it is the part written here: each
# `status` leaves the pods it saw in $cluster_status_file, next to the lock, and the next `status` is
# compared with that file. The comparison is by UID, because a replaced pod of a Deployment has a new
# name and the same name can carry a new UID (a StatefulSet pod).
# Tried against nonprod: a first reading with no file, a second with nothing changed, a Deployment rolled
# out between two readings. Not tried: a pod deleted and recreated under the same name, a pod with no
# container status yet, a kubectl that cannot reach the server.

set -g cluster_status_file $cluster_state_dir/status-readings.tsv

# One tab-separated line per pod: namespace/name, UID, containers ready, containers in all, restarts,
# and the state: Terminating for a pod that is being deleted (it still reads 1/1 until it is gone),
# else the pod's phase.
function _status_pod_lines
    set -l rows (timeout 30 kubectl --context $cluster_context get pods -A -o jsonpath='{range .items[*]}{.metadata.namespace}{"\t"}{.metadata.name}{"\t"}{.metadata.uid}{"\t"}{range .status.containerStatuses[*]}{.ready}{","}{end}{"\t"}{range .status.containerStatuses[*]}{.restartCount}{","}{end}{"\t"}{.status.phase}{"\t"}{.metadata.deletionTimestamp}{"\n"}{end}')
    or begin
        echo "cannot list the pods of $cluster_context; is the tunnel open (fish scripts/cluster/cluster.fish open)?" >&2
        return 1
    end
    for row in $rows
        set -l field (string split \t -- $row)
        set -l ready 0
        set -l all 0
        for flag in (string split --no-empty , -- $field[4])
            set all (math $all + 1)
            test $flag = true; and set ready (math $ready + 1)
        end
        set -l restarts 0
        for count in (string split --no-empty , -- $field[5])
            set restarts (math $restarts + $count)
        end
        set -l state $field[6]
        test -n "$field[7]"; and set state Terminating
        printf '%s\t%s\t%s\t%s\t%s\t%s\n' $field[1]/$field[2] $field[3] $ready $all $restarts $state
    end
end

# List every pod with its readiness, restarts and UID, then name each pod that is new since the previous
# `status` (not in that reading by UID), each that is gone, and each whose restarts grew; say so when none
# changed, or that there is no previous reading.
function cluster_status
    set -l now (_status_pod_lines); or return 1
    if test (count $now) -eq 0
        echo "the cluster lists no pods" >&2
        return 1
    end

    printf '%-60s %-6s %-9s %-12s %s\n' POD READY RESTARTS STATE UID
    for line in $now
        set -l field (string split \t -- $line)
        printf '%-60s %-6s %-9s %-12s %s\n' $field[1] $field[3]/$field[4] $field[5] $field[6] $field[2]
    end

    if not test -f $cluster_status_file
        echo
        echo "no previous reading: this one is kept for the next status"
        printf '%s\n' $now >$cluster_status_file; or return 1
        return 0
    end

    set -l before (cat $cluster_status_file)
    set -l before_names
    set -l before_uids
    set -l before_restarts
    for line in $before
        set -l field (string split \t -- $line)
        set -a before_names $field[1]
        set -a before_uids $field[2]
        set -a before_restarts $field[5]
    end

    set -l changes
    set -l now_uids
    set -l now_names
    for line in $now
        set -l field (string split \t -- $line)
        set -a now_uids $field[2]
        set -a now_names $field[1]
        set -l index (contains -i -- $field[2] $before_uids)
        if test -z "$index"
            if contains -- $field[1] $before_names
                set -a changes "replaced: $field[1] has a new UID, $field[2]"
            else
                set -a changes "new: $field[1] ($field[2])"
            end
        else if test $field[5] -gt $before_restarts[$index]
            set -a changes "restarted: $field[1] went from $before_restarts[$index] to $field[5] restarts"
        end
    end
    for line in $before
        set -l field (string split \t -- $line)
        # a name still listed with another UID was reported above as replaced
        if not contains -- $field[2] $now_uids; and not contains -- $field[1] $now_names
            set -a changes "gone: $field[1] ($field[2])"
        end
    end

    echo
    if test (count $changes) -eq 0
        echo "since the previous status: no pod was replaced and no restart count grew"
    else
        echo "since the previous status:"
        printf '  %s\n' $changes
    end
    printf '%s\n' $now >$cluster_status_file
end
