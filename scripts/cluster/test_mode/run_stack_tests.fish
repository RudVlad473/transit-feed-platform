#!/usr/bin/env fish
# Run one command with the ingest reading the test broker, then put the live feed back (D-01). From
# the repository root, under the cluster wrapper:
#
#   fish scripts/cluster/lifecycle/with_cluster.fish -- fish scripts/cluster/test_mode/run_stack_tests.fish [-- <command> [args...]]
#
# With no command it runs the browser specs tagged @emulator, with FEED_TEST_MODE=1 so Playwright
# includes them, inside with_test_broker.fish so the publisher reaches the test broker. A given
# command gets neither. The command is an external program (run through env) and starts only after the ingest's log names the test broker and a warm-up report has
# reached the event log. The exit status is the command's; 2 for bad usage; 1 if setup or restore
# failed. On a failing command the logs of the ingest, console-server and mosquitto are written to
# build/stack-test-logs/ before the restore. It holds the test-mode lock for the whole run and is
# refused, with status 1, while that is taken.
#
# From the apply onward every path ends in the restore, and a handler is there so INT and TERM, sent
# to the process group, reach it too. Not covered: SIGHUP, SIGKILL and a reboot, which leave test mode
# on (leave_test_mode.fish gets out of it). Tried against the cluster: a command that succeeds and one that fails; INT and
# TERM during the command; INT during setup (the command is not started); a held test-mode lock. Not
# tried: a setup that fails by itself, a failing restore, a second signal during the restore.

# kubectl and kustomize are pinned in mise.toml and are not on PATH outside `mise exec`.
if begin
        not command -q kubectl; or not command -q kustomize
    end
    and command -q mise; and not set -q HSL_STACK_UNDER_MISE
    set -lx HSL_STACK_UNDER_MISE 1
    exec mise exec -- fish (status filename) $argv
end

set -l inside 0
if test "$argv[1]" = --inside
    set inside 1
    set -e argv[1]
end

set -l command_line env FEED_TEST_MODE=1 fish (status dirname)/with_test_broker.fish -- \
    pnpm --dir tests/browser exec playwright test --grep @emulator --retries=0
if test (count $argv) -gt 0
    if test (count $argv) -lt 2; or test "$argv[1]" != --
        echo "usage: run_stack_tests.fish [-- <command> [args...]]" >&2
        exit 2
    end
    set command_line $argv[2..-1]
end

for tool in kubectl kustomize
    if not command -q $tool
        echo "$tool is not on PATH (see mise.toml)" >&2
        exit 1
    end
end
if not test -f deploy/overlays/test/kustomization.yaml
    echo "run this from the repository root: deploy/overlays/test not found" >&2
    exit 1
end

source (status dirname)/../lib/test_mode.fish; or exit 1

if test $inside -eq 0
    run_holding_test_mode_lock (status filename) --inside $argv
    exit $status
end

# A handler stops fish from dying of the signal, so the restore below is still reached.
set -g stack_interrupted 0
function _on_stop_signal --on-signal INT --on-signal TERM
    set -g stack_interrupted 1
end

set -l result 1
if apply_test_overlay; and ingest_names_test_broker; and wait_for_test_ingest; and test $stack_interrupted -eq 0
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
    echo "restoring the live feed failed; run: fish scripts/cluster/lifecycle/up_cluster.fish, then fish scripts/cluster/lifecycle/close_cluster.fish" >&2
    set result 1
end
exit $result
