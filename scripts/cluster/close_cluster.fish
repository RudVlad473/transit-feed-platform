#!/usr/bin/env fish
# Remove the hold and pause the k3d cluster hsl, unless a command is still using it. Safe to run
# twice. It takes no argument. What was and was not tested: see cluster_state.fish.

if test (count $argv) -ne 0
    echo "usage: close_cluster.fish (no argument)" >&2
    exit 2
end

source (status dirname)/cluster_state.fish; or exit 1

if test -e $cluster_hold_file
    trash-put $cluster_hold_file; or exit 1
end
close_if_unused
