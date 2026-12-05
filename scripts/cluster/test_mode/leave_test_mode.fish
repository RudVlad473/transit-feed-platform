#!/usr/bin/env fish
# Put the live feed back and close cluster hsl: the way out of enter_test_mode.fish, and the recovery
# when a test run was killed and left test mode on. From the repository root; it takes no argument:
#
#   fish scripts/cluster/test_mode/leave_test_mode.fish
#
# It unpauses a paused cluster itself and does not wait for it to be healthy first, so a broken test
# mode can still be left. It removes the hold; while another command uses the cluster, the cluster
# stays open until that one ends. Exit status 0 when the live feed is back, 2 for bad usage, 1
# otherwise; when the restore fails the cluster stays held open and the message says what to run. It
# refuses while the test-mode lock is held. A stopped or absent cluster is not started here. Not
# covered: SIGHUP, SIGKILL and a reboot during the run. Tried against the cluster: under the wrapper,
# from a paused cluster without it, a held lock. Not tried: INT, TERM, a failing restore.

# kubectl and kustomize are pinned in mise.toml and are not on PATH outside `mise exec`.
if begin
        not command -q kubectl; or not command -q kustomize
    end
    and command -q mise; and not set -q HSL_LEAVE_UNDER_MISE
    set -lx HSL_LEAVE_UNDER_MISE 1
    exec mise exec -- fish (status filename) $argv
end

set -l inside 0
if test "$argv[1]" = --inside
    set inside 1
    set -e argv[1]
end
if test (count $argv) -ne 0
    echo "usage: leave_test_mode.fish (no argument)" >&2
    exit 2
end

for tool in kubectl kustomize
    if not command -q $tool
        echo "$tool is not on PATH (see mise.toml)" >&2
        exit 1
    end
end
if not test -f deploy/overlays/local/3-services/kustomization.yaml
    echo "run this from the repository root: deploy/overlays/local/3-services not found" >&2
    exit 1
end

source (status dirname)/../lib/test_mode.fish; or exit 1

if test $inside -eq 0
    run_holding_test_mode_lock (status filename) --inside
    exit $status
end

# A handler stops fish from dying of the signal, so a restore that has started is waited for.
function _on_stop_signal --on-signal INT --on-signal TERM
end

# The hold first, as open_cluster.fish does: no command that ends meanwhile pauses the cluster.
touch $cluster_hold_file; or exit 1
if not open_nodes >&2
    remove_hold; or echo "the hold is still set; run fish scripts/cluster/lifecycle/close_cluster.fish" >&2
    exit 1
end
if not restore_in_own_session
    echo "restoring the live feed failed, the cluster stays held open; run: fish scripts/cluster/lifecycle/up_cluster.fish, then fish scripts/cluster/lifecycle/close_cluster.fish" >&2
    exit 1
end
setsid --wait fish --no-config (status dirname)/../lifecycle/close_cluster.fish
