#!/usr/bin/env fish
# Run one command with the test broker reachable at 127.0.0.1:18883, through a port-forward that
# lives as long as the command. The cluster must be open and in test mode. From anywhere:
#
#   fish scripts/cluster/test_mode/with_test_broker.fish -- <command> [args...]
#
# The command is an external program (run through env). The exit status is the command's; 2 for bad
# usage; 1 when the port is taken or the forward does not listen in 30 s, and then the command is not
# run. The forward is killed after the command, also after a failing one and after an INT or TERM to
# the process group. Not covered: SIGHUP and SIGKILL, which can leave the forward behind. Tried
# against the cluster: a publish, a failing command, INT during the command, a taken port, no test
# broker. Not tried: TERM.

# kubectl is pinned in mise.toml and is not on PATH outside `mise exec`.
if not command -q kubectl; and command -q mise; and not set -q HSL_BROKER_UNDER_MISE
    set -lx HSL_BROKER_UNDER_MISE 1
    exec mise exec -- fish (status filename) $argv
end

if test (count $argv) -lt 2; or test "$argv[1]" != --
    echo "usage: with_test_broker.fish -- <command> [args...]" >&2
    exit 2
end
set -l command_line $argv[2..-1]
set -l port 18883
set -l listen_limit 30

if not command -q kubectl
    echo "kubectl is not on PATH (see mise.toml)" >&2
    exit 1
end
if test -n "$(ss -H -ltn "sport = :$port")"
    echo "local port $port is in use; the command would talk to whatever holds it" >&2
    exit 1
end

# A handler stops fish from dying of the signal, so the forward below is still killed.
set -g broker_interrupted 0
function _on_stop_signal --on-signal INT --on-signal TERM
    set -g broker_interrupted 1
end

kubectl --context k3d-hsl -n hsl-platform port-forward --address 127.0.0.1 svc/mosquitto $port:1883 >/dev/null &
set -l forward_pid $last_pid

set -l listening no
set -l deadline (math (date +%s) + $listen_limit)
while test (date +%s) -lt $deadline; and test $broker_interrupted -eq 0
    if test -n "$(ss -H -ltn "sport = :$port")"
        set listening yes
        break
    end
    kill -0 $forward_pid 2>/dev/null; or break
    sleep 0.2
end

set -l result 1
if test $listening = yes; and test $broker_interrupted -eq 0
    env -- $command_line
    set result $status
else
    echo "the port-forward to the test broker did not listen on $port (is test mode on?); the command was not run" >&2
end

kill $forward_pid 2>/dev/null
wait $forward_pid 2>/dev/null
exit $result
