#!/usr/bin/env fish
# Stop the local platform's k3d cluster hsl and keep its state; up_cluster.fish starts it again.
# Safe to run twice: a cluster that is already stopped, or was never created, is reported and
# the script exits 0. Run it from the repository root; it takes no argument. To remove the
# cluster instead, run `k3d cluster delete hsl`.
#
# A paused cluster is unpaused before it is stopped, and the hold of open_cluster.fish is removed.
# It takes no users lock: a command still using the cluster loses it, and a wrapper that ends while
# the stop runs may pause a container under it. Tested from a pause of minutes; not tested: pauses of
# hours, Windows sleep, a reboot.

# k3d is pinned in mise.toml and is not on PATH outside `mise exec`.
if not command -q k3d; and command -q mise; and not set -q HSL_DOWN_UNDER_MISE
    set -lx HSL_DOWN_UNDER_MISE 1
    exec mise exec -- fish (status filename) $argv
end

if test (count $argv) -ne 0
    echo "usage: down_cluster.fish (no argument)" >&2
    exit 2
end

source (status dirname)/cluster_state.fish; or exit 1
remove_hold; or exit 1

if not k3d cluster list hsl >/dev/null 2>&1
    echo "cluster hsl does not exist, nothing to stop"
    exit 0
end

# A paused load balancer is not "running", so unpause before the test below.
set -l state (cluster_state); or exit 1
if contains -- $state paused mixed
    open_nodes; or exit 1
end

# Quoted: a missing container prints nothing, and an unquoted empty substitution leaves `test` one
# argument short. No test pins this fix (plan 01-19): the state it needs is a cluster named hsl
# whose load balancer container is gone, and this script names hsl on every line, so a test would
# have to destroy the running cluster, while a stub of docker or k3d would test the stub. What it
# would take is the cluster name as a parameter of both cluster scripts, then a real test that
# creates a throwaway cluster with `k3d cluster create <name> --no-lb`.
set -l balancer_state (docker inspect -f '{{.State.Status}}' k3d-hsl-serverlb 2>/dev/null)
if test "$balancer_state" != running
    echo "cluster hsl is already stopped"
    exit 0
end

k3d cluster stop hsl; or exit 1
echo "cluster hsl stopped; start it again with up_cluster.fish"
