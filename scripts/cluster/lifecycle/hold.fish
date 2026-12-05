# `cluster.fish run`, `open` and `close`: using the paused cluster. Source this file after
# state.fish; it is not run. What was and was not tested about pausing: see state.fish.

# A handler, even an empty one, stops fish from dying of the signal: it goes on once the foreground
# job has ended. The inner run defines it only just before the command, see cluster_run.
function _keep_waiting_on_signals
    function _on_stop_signal --on-signal INT --on-signal TERM
    end
end

# run -- <command> [args...]: unpause the cluster, wait until it is healthy, run the command, then
# pause it again unless another run or a hold still needs it.
#
# The command is an external program (run through env), with its arguments untouched. The exit status
# is the command's; 2 for bad usage; 1 if the cluster cannot be opened or is not healthy, and then
# the command is not run. The messages of `run` go to stderr, so stdout is the command's.
#
# It runs twice. The outer run starts the inner one (--inside) under a shared flock on the users
# lock, so the lock is taken before the cluster is opened, and closes after the lock is released.
# flock -o keeps the lock out of the command's children, so a process the command leaves behind does
# not hold the cluster open.
#
# INT and TERM, sent to the process group (Ctrl-C, timeout): flock ignores them, so it holds the lock
# until the command has really ended. While opening, the inner run dies of the signal and the command
# is not started. While the command runs, both runs wait for it, then close. A command that ignores
# the signal keeps the wrapper and the cluster open until it ends. A signal sent to the wrapper's own
# process id only is ignored: the command runs on and the wrapper closes after it. The closing step
# runs in a session of its own (setsid), so a signal to the process group does not reach it or its
# `docker pause`; tried with repeated INT and with repeated TERM during the close. Not covered: SIGHUP
# and SIGKILL (the cluster may stay open until the next use), and a signal that arrives while it
# still waits for the lock (the command then runs anyway).
function cluster_run
    set -l inside 0
    if test "$argv[1]" = --inside
        set inside 1
        set -e argv[1]
    end
    if test (count $argv) -lt 2; or test "$argv[1]" != --
        usage_error "cluster.fish run -- <command> [args...]"
    end

    if test $inside -eq 1
        open_nodes >&2; or exit 1
        wait_healthy >&2; or exit 1
        _keep_waiting_on_signals
        env -- $argv[2..-1]
        exit $status
    end

    _keep_waiting_on_signals
    env --ignore-signal=INT,TERM flock -s -o $cluster_users_lock \
        env --default-signal=INT,TERM fish --no-config $cluster_cli run --inside $argv
    set -l result $status

    # INT and TERM must not abort the close and leave the cluster running. Ignoring them is not
    # enough, since docker installs handlers of its own, so the close leaves the signalled group.
    setsid --wait fish --no-config -c 'source $argv[1]; and close_if_unused' $cluster_script >&2
    or echo "cluster.fish run: closing failed; run fish scripts/cluster/cluster.fish close" >&2
    exit $result
end

# open: unpause, wait until healthy and leave it open. It sets a hold, so nothing pauses the cluster
# until `close`. The hold is set first. If the containers cannot be unpaused, a hold this run created
# is removed again; after a health timeout it stays. The hold is a file, so it survives a reboot.
# A stopped or absent cluster is not started here: that is `up`.
function cluster_open
    set -l created_hold no
    test -e $cluster_hold_file; or set created_hold yes
    touch $cluster_hold_file; or exit 1
    if not open_nodes
        if test $created_hold = yes
            remove_hold; or echo "the hold is still set; run fish scripts/cluster/cluster.fish close" >&2
        end
        exit 1
    end
    wait_healthy; or exit 1
    echo "cluster hsl is open; close it with fish scripts/cluster/cluster.fish close"
end

# close: remove the hold and pause the cluster, unless a command is still using it. Safe to run twice.
function cluster_close
    remove_hold; or exit 1
    close_if_unused
end
