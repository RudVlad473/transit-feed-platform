#!/usr/bin/env fish
# Open the paused k3d cluster hsl, wait until it is healthy and leave it open: it sets a hold, so
# nothing pauses it until close_cluster.fish. The hold is set first and stays if opening fails.
# A stopped or absent cluster is not started here; run up_cluster.fish. It takes no argument.
# What was and was not tested: see cluster_state.fish.

if test (count $argv) -ne 0
    echo "usage: open_cluster.fish (no argument)" >&2
    exit 2
end

source (status dirname)/cluster_state.fish; or exit 1

touch $cluster_hold_file; or exit 1
open_nodes; or exit 1
wait_healthy; or exit 1
echo "cluster hsl is open; close it with fish scripts/cluster/close_cluster.fish"
