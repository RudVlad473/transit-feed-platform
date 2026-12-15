# `cluster.fish run -- <command> [args...]`. Source this file after state.fish and tunnel.fish; it is
# not run.
#
# Holds the cluster lock, opens the tunnel (and leaves it open), refuses a clock too far from the
# server's, refuses while the flag `live-feed` is on or cannot be read (a test run would put fake
# vehicles beside live ones), waits until the cluster is healthy and runs the command with the test
# broker reachable at 127.0.0.1 on the `test_broker_port` of project.toml, through a port-forward that
# lives as long as the command. The command is an external program (run through env), run from the
# caller's directory with its arguments untouched.
# The status is the command's; 2 for bad usage; 1 when the lock is held or the setup failed, and then
# the command is not run. The messages of `run` go to stderr, so stdout is the command's. After a
# failing command the deployments' logs are written to build/stack-test-logs/. The
# forward is killed after the command, also after a failing one and after an INT or TERM to the
# process group.
#
# Tried against the cluster: a command that succeeds and one that fails, a taken test broker port,
# a clock ahead of the server's (a `date` that adds 5 s), INT during the command, a deploy refused
# meanwhile, `live-feed` on (refused), off (run) and unreadable with the flag service at 0 replicas
# (refused).
# Not tried: TERM, INT during the setup, a clock really skewed by WSL sleep, a forward that dies while
# the command runs, SIGHUP and SIGKILL (which can leave the port-forward behind).

set -g cluster_broker_listen_limit 30
set -g cluster_clock_limit 2

# A handler stops fish from dying of the signal, so the kill of the port-forward is still reached.
function _note_stop_signals
    set -g cluster_stop_requested 0
    function _on_stop_signal --on-signal INT --on-signal TERM
        set -g cluster_stop_requested 1
    end
end

# The publisher stamps reports with this machine's clock and the ingest reads the server's, so refuse
# when they are far apart. The server's time is compared with the midpoint of the two local readings
# taken around the SSH call, which leaves at most half of that call as error.
function check_clock
    set -l before (date +%s.%N)
    set -l server (ssh -o BatchMode=yes $cluster_host date +%s.%N)
    or begin
        echo "could not read the clock of $cluster_host; check: ssh $cluster_host true" >&2
        return 1
    end
    set -l after (date +%s.%N)
    set -l ahead (math -s3 "($before + $after) / 2 - $server")
    if test (math -s3 "abs($ahead)") -gt $cluster_clock_limit
        echo "refused: this machine's clock is $ahead s ahead of $cluster_host's (limit $cluster_clock_limit s), and the publisher stamps reports with this machine's clock" >&2
        echo "set this machine's clock (restarting WSL with `wsl --shutdown` from Windows does it), then run the command again" >&2
        return 1
    end
    echo "      this machine's clock is $ahead s ahead of $cluster_host's"
end

function check_feed_flag
    set -l remedy "turn live-feed off in Flipt's page (mise run nonprod:open), then run the command again"
    set -l flag (read_live_feed_flag)
    or begin
        echo "refused: the live-feed flag could not be read" >&2
        echo $remedy >&2
        return 1
    end
    if test $flag = on
        echo "refused: nonprod reads HSL's live feed (live-feed is on), and a test run would publish fake vehicles beside live ones" >&2
        echo $remedy >&2
        return 1
    end
    echo "      live-feed is off"
end

function cluster_run
    if test (count $argv) -lt 2; or test "$argv[1]" != --
        usage_error "cluster.fish run -- <command> [args...]"
    end

    # fish cannot hold a lock itself, so the run restarts under flock.
    if not set -q HSL_RUN_HOLDS_CLUSTER_LOCK
        set -lx HSL_RUN_HOLDS_CLUSTER_LOCK 1
        run_holding_cluster_lock $cluster_cli run $argv
        exit $status
    end
    # Not passed on: a `cluster.fish run` started by the command takes the lock like any other.
    set -e HSL_RUN_HOLDS_CLUSTER_LOCK

    tunnel_open >&2; or exit 1
    check_clock >&2; or exit 1
    check_feed_flag >&2; or exit 1
    wait_healthy >&2; or exit 1

    set -l port $cluster_broker_port
    set -l holder (ss -H -ltnp "sport = :$port")
    if test -n "$holder"
        echo "local port $port is in use; the command would talk to whatever holds it. Stop it and run again" >&2
        printf '%s\n' $holder >&2
        exit 1
    end

    _note_stop_signals
    kubectl --context $cluster_context -n $cluster_namespace port-forward --address 127.0.0.1 svc/mosquitto $port:1883 >/dev/null &
    set -l forward_pid $last_pid

    set -l listening no
    set -l deadline (math (date +%s) + $cluster_broker_listen_limit)
    while test (date +%s) -lt $deadline; and test $cluster_stop_requested -eq 0
        if test -n "$(ss -H -ltn "sport = :$port")"
            set listening yes
            break
        end
        kill -0 $forward_pid 2>/dev/null; or break
        sleep 0.2
    end

    set -l result 1
    if test $listening = yes; and test $cluster_stop_requested -eq 0
        env -- $argv[2..-1]
        set result $status
        if test $result -ne 0
            set -l logs $repo_root/build/stack-test-logs
            mkdir -p $logs
            for deployment in hfp-feed-ingest console-server mosquitto
                timeout 60 kubectl --context $cluster_context -n $cluster_namespace logs deploy/$deployment --all-containers >$logs/$deployment.log 2>&1
            end
            echo "the command exited $result; deployment logs are in $logs/" >&2
        end
    else
        echo "the port-forward to the test broker did not listen on $port; the command was not run. Deploy again with: fish scripts/cluster/cluster.fish deploy" >&2
    end

    kill $forward_pid 2>/dev/null
    wait $forward_pid 2>/dev/null
    exit $result
end
