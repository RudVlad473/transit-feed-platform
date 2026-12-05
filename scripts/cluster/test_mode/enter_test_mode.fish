#!/usr/bin/env fish
# Switch the ingest to the test broker and leave it there, with cluster hsl held open, for manual play
# (D-01). From the repository root; it takes no argument:
#
#   fish scripts/cluster/test_mode/enter_test_mode.fish
#   fish scripts/cluster/test_mode/leave_test_mode.fish     (afterwards)
#
# Exit status 0 when test mode is on, 2 for bad usage, 1 otherwise. When setting it up fails or is
# interrupted by INT or TERM, the live feed is restored and the cluster closed; when the restore
# fails too, the cluster stays held open and the message says what to run. It refuses while the
# test-mode lock is held, and holds it only while it runs: test mode left on holds no lock. Not
# covered: SIGHUP, SIGKILL and a reboot during the run. Tried against the cluster: success, INT
# during setup, a held lock. Not tried: TERM, a setup that fails by itself, a failing restore.

# kubectl and kustomize are pinned in mise.toml and are not on PATH outside `mise exec`.
if begin
        not command -q kubectl; or not command -q kustomize
    end
    and command -q mise; and not set -q HSL_ENTER_UNDER_MISE
    set -lx HSL_ENTER_UNDER_MISE 1
    exec mise exec -- fish (status filename) $argv
end

set -l inside 0
if test "$argv[1]" = --inside
    set inside 1
    set -e argv[1]
end
if test (count $argv) -ne 0
    echo "usage: enter_test_mode.fish (no argument)" >&2
    exit 2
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
    run_holding_test_mode_lock (status filename) --inside
    exit $status
end

# A handler stops fish from dying of the signal, so the restore below is still reached.
set -g enter_interrupted 0
function _on_stop_signal --on-signal INT --on-signal TERM
    set -g enter_interrupted 1
end

set -l scripts (status dirname)
set -l ready no
if fish --no-config $scripts/../lifecycle/open_cluster.fish >&2
    if test $enter_interrupted -eq 0; and apply_test_overlay; and ingest_names_test_broker; and wait_for_test_ingest; and test $enter_interrupted -eq 0
        set ready yes
    else
        echo "test mode was not set up; restoring the live feed" >&2
        if not restore_in_own_session
            echo "restoring the live feed failed, the cluster stays held open; run: fish scripts/cluster/lifecycle/up_cluster.fish, then fish scripts/cluster/lifecycle/close_cluster.fish" >&2
            exit 1
        end
    end
end

if test $ready = no
    setsid --wait fish --no-config $scripts/../lifecycle/close_cluster.fish >&2
    or echo "closing failed; run fish scripts/cluster/lifecycle/close_cluster.fish" >&2
    exit 1
end

echo "test mode is on and cluster hsl is held open."
echo "publish: fish scripts/cluster/test_mode/with_test_broker.fish -- <command>   (the broker is 127.0.0.1:18883 while the command runs)"
echo "leave:   fish scripts/cluster/test_mode/leave_test_mode.fish"
