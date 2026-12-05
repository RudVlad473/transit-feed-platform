#!/usr/bin/env fish
# Open the paused k3d cluster hsl, wait until it is healthy and leave it open: it sets a hold, so
# nothing pauses it until close_cluster.fish. The hold is set first. If the containers cannot be
# unpaused, a hold this run created is removed again; after a health timeout it stays. The hold is a
# file, so it survives a reboot: close_cluster.fish removes it.
# A stopped or absent cluster is not started here; run up_cluster.fish. It takes no argument.
# What was and was not tested: see cluster_state.fish.

if test (count $argv) -ne 0
    echo "usage: open_cluster.fish (no argument)" >&2
    exit 2
end

source (status dirname)/../lib/cluster_state.fish; or exit 1

set -l created_hold no
test -e $cluster_hold_file; or set created_hold yes
touch $cluster_hold_file; or exit 1
if not open_nodes
    if test $created_hold = yes
        remove_hold; or echo "the hold is still set; run fish scripts/cluster/lifecycle/close_cluster.fish" >&2
    end
    exit 1
end
wait_healthy; or exit 1
echo "cluster hsl is open; close it with fish scripts/cluster/lifecycle/close_cluster.fish"
