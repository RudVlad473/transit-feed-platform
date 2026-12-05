# The subcommands of test_mode.fish. Source this file after overlay.fish; it is not run.
# Not covered by any of them: SIGHUP, SIGKILL and a reboot, which can leave test mode on (`leave`
# gets out of it) or a port-forward behind.

# A handler stops fish from dying of the signal, so a restore or a kill that follows is still reached.
function _note_stop_signals
    set -g stop_requested 0
    function _on_stop_signal --on-signal INT --on-signal TERM
        set -g stop_requested 1
    end
end

# fish cannot hold a lock itself: run the subcommand again, with --inside, under the test-mode lock,
# and exit with its status.
function _run_under_test_mode_lock
    run_holding_test_mode_lock $test_mode_cli $argv[1] --inside $argv[2..-1]
    exit $status
end

function _restore_failed
    echo "restoring the live feed failed$argv[1]; run: fish scripts/cluster/cluster.fish up, then fish scripts/cluster/cluster.fish close" >&2
end

# enter: switch the ingest to the test broker and leave it there, with the cluster held open, for
# manual play. When setting it up fails or is interrupted by INT or TERM, the live feed is restored
# and the cluster closed; when the restore fails too, the cluster stays held open and the message
# says what to run. It refuses while the test-mode lock is held, and holds it only while it runs:
# test mode left on holds no lock. Tried against the cluster: success, INT during setup, a held
# lock. Not tried: TERM, a setup that fails by itself, a failing restore.
function test_mode_enter
    test "$argv[1]" = --inside; or _run_under_test_mode_lock enter
    _note_stop_signals

    set -l ready no
    if fish --no-config $cluster_cli open >&2
        if test $stop_requested -eq 0; and apply_test_overlay; and ingest_names_test_broker; and wait_for_test_ingest; and test $stop_requested -eq 0
            set ready yes
        else
            echo "test mode was not set up; restoring the live feed" >&2
            if not restore_in_own_session
                _restore_failed ", the cluster stays held open"
                exit 1
            end
        end
    end

    if test $ready = no
        setsid --wait fish --no-config $cluster_cli close >&2
        or echo "closing failed; run fish scripts/cluster/cluster.fish close" >&2
        exit 1
    end

    echo "test mode is on and cluster hsl is held open."
    echo "publish: fish scripts/cluster/test_mode.fish forward -- <command>   (the broker is 127.0.0.1:18883 while the command runs)"
    echo "leave:   fish scripts/cluster/test_mode.fish leave"
end

# leave: put the live feed back and close the cluster. The way out of `enter`, and the recovery when
# a test run was killed and left test mode on. It unpauses a paused cluster itself and does not wait
# for it to be healthy first, so a broken test mode can still be left. It removes the hold; while
# another command uses the cluster, the cluster stays open until that one ends. When the restore
# fails the cluster stays held open and the message says what to run. It refuses while the test-mode
# lock is held. A stopped or absent cluster is not started here. Tried against the cluster: under
# `cluster.fish run`, from a paused cluster without it, a held lock. Not tried: INT, TERM, a failing
# restore.
function test_mode_leave
    test "$argv[1]" = --inside; or _run_under_test_mode_lock leave
    _note_stop_signals

    # The hold first, as `open` does: no command that ends meanwhile pauses the cluster.
    touch $cluster_hold_file; or exit 1
    if not open_nodes >&2
        remove_hold; or echo "the hold is still set; run fish scripts/cluster/cluster.fish close" >&2
        exit 1
    end
    if not restore_in_own_session
        _restore_failed ", the cluster stays held open"
        exit 1
    end
    setsid --wait fish --no-config $cluster_cli close
end

# run [-- <command> [args...]]: run one command with the ingest reading the test broker, then put the
# live feed back. Meant to run under `cluster.fish run`. With no command it runs the browser specs
# tagged @emulator, with FEED_TEST_MODE=1 so Playwright includes them, under `forward` so the
# publisher reaches the test broker. A given command gets neither. The command is an external program
# (run through env) and starts only after the ingest's log names the test broker and a warm-up report
# has reached the event log. The status is the command's; 1 if setup or restore failed. On a failing
# command the logs of the ingest, console-server and mosquitto are written to build/stack-test-logs/
# before the restore. It holds the test-mode lock for the whole run and is refused, with status 1,
# while that is taken. From the apply onward every path ends in the restore, INT and TERM sent to the
# process group included. Tried against the cluster: a command that succeeds and one that fails; INT
# and TERM during the command; INT during setup (the command is not started); a held test-mode lock.
# Not tried: a setup that fails by itself, a failing restore, a second signal during the restore.
function test_mode_run
    set -l inside 0
    if test "$argv[1]" = --inside
        set inside 1
        set -e argv[1]
    end

    set -l command_line env FEED_TEST_MODE=1 fish $test_mode_cli forward -- \
        pnpm --dir tests/browser exec playwright test --grep @emulator --retries=0
    if test (count $argv) -gt 0
        if test (count $argv) -lt 2; or test "$argv[1]" != --
            usage_error "test_mode.fish run [-- <command> [args...]]"
        end
        set command_line $argv[2..-1]
    end

    test $inside -eq 1; or _run_under_test_mode_lock run $argv
    _note_stop_signals

    set -l result 1
    if apply_test_overlay; and ingest_names_test_broker; and wait_for_test_ingest; and test $stop_requested -eq 0
        env -- $command_line
        set result $status
        if test $result -ne 0
            set -l logs build/stack-test-logs
            mkdir -p $logs
            for deployment in hfp-feed-ingest console-server mosquitto
                $test_mode_kubectl logs deploy/$deployment --all-containers >$logs/$deployment.log 2>&1
            end
            echo "the command exited $result; deployment logs are in $logs/" >&2
        end
    else
        echo "test mode was not set up; the command was not run" >&2
    end

    if not restore_in_own_session
        _restore_failed ""
        set result 1
    end
    exit $result
end

# forward -- <command> [args...]: run one command with the test broker reachable at 127.0.0.1:18883,
# through a port-forward that lives as long as the command. The cluster must be open and in test
# mode. Runs from the caller's directory. The command is an external program (run through env). The
# status is the command's; 1 when the port is taken or the forward does not listen in 30 s, and then
# the command is not run. The forward is killed after the command, also after a failing one and after
# an INT or TERM to the process group. Tried against the cluster: a publish, a failing command, INT
# during the command, a taken port, no test broker. Not tried: TERM.
function test_mode_forward
    if test (count $argv) -lt 2; or test "$argv[1]" != --
        usage_error "test_mode.fish forward -- <command> [args...]"
    end
    set -l port 18883
    set -l listen_limit 30
    if test -n "$(ss -H -ltn "sport = :$port")"
        echo "local port $port is in use; the command would talk to whatever holds it" >&2
        exit 1
    end

    _note_stop_signals
    kubectl --context k3d-hsl -n hsl-platform port-forward --address 127.0.0.1 svc/mosquitto $port:1883 >/dev/null &
    set -l forward_pid $last_pid

    set -l listening no
    set -l deadline (math (date +%s) + $listen_limit)
    while test (date +%s) -lt $deadline; and test $stop_requested -eq 0
        if test -n "$(ss -H -ltn "sport = :$port")"
            set listening yes
            break
        end
        kill -0 $forward_pid 2>/dev/null; or break
        sleep 0.2
    end

    set -l result 1
    if test $listening = yes; and test $stop_requested -eq 0
        env -- $argv[2..-1]
        set result $status
    else
        echo "the port-forward to the test broker did not listen on $port (is test mode on?); the command was not run" >&2
    end

    kill $forward_pid 2>/dev/null
    wait $forward_pid 2>/dev/null
    exit $result
end
