#!/usr/bin/env fish
# Test mode: the ingest reads a local test broker in place of the live feed (D-01).
#
#   fish scripts/cluster/test_mode.fish enter                    switch it on and hold the cluster open
#   fish scripts/cluster/test_mode.fish forward -- <command>     run a command that reaches the broker
#   fish scripts/cluster/test_mode.fish leave                    live feed back, cluster closed
#   fish scripts/cluster/cluster.fish run -- fish scripts/cluster/test_mode.fish run [-- <command>]
#                                                                on for one command, then restored
#
# Exit status 2 for bad usage; `run` and `forward` exit with the command's status; otherwise 0 or 1.
# What each subcommand does and what was tried is written above its function in test_mode/.

set -l here (status dirname)
source $here/command_line.fish; or exit 1

set -l usage "test_mode.fish enter | leave | run [-- <command>] | forward -- <command>"
set -l subcommand $argv[1]
set -e argv[1]
switch "$subcommand"
    case enter leave run
        ensure_tools (status filename) kubectl kustomize -- $subcommand $argv
        require_tools kubectl kustomize
        cd $repo_root; or exit 1
    case forward
        ensure_tools (status filename) kubectl -- $subcommand $argv
        require_tools kubectl
    case '*'
        usage_error $usage
end

source $here/test_mode/overlay.fish; or exit 1
source $here/test_mode/subcommands.fish; or exit 1
switch $subcommand
    case enter leave
        # `--inside` is the run under the test-mode lock, see the functions.
        test "$argv" = --inside; or require_no_arguments "test_mode.fish $subcommand" $argv
        test_mode_$subcommand $argv
    case run forward
        test_mode_$subcommand $argv
end
