#!/usr/bin/env fish
# The k3d cluster hsl: the local one, which is normally paused, and nonprod on netcup-hsl (`deploy`).
#
#   fish scripts/cluster/cluster.fish deploy                   deploy the working tree to nonprod
#   fish scripts/cluster/cluster.fish up                      create or redeploy it
#   fish scripts/cluster/cluster.fish run -- <command> [args]  open it, run the command, close it
#   fish scripts/cluster/cluster.fish open                     open it and hold it open
#   fish scripts/cluster/cluster.fish close                    drop the hold and pause it
#   fish scripts/cluster/cluster.fish down                     stop it without removing it
#
# Exit status 2 for bad usage; `run` exits with the command's status; otherwise 0 or 1. What each
# subcommand does and what was tried is written above its function in lifecycle/.

set -l here (status dirname)
source $here/command_line.fish; or exit 1

set -l subcommand $argv[1]
set -e argv[1]
switch "$subcommand"
    case up down
        ensure_tools (status filename) k3d kubectl kustomize -- $subcommand $argv
        cd $repo_root; or exit 1
    case deploy
        ensure_tools (status filename) kubectl kustomize skaffold yq -- $subcommand $argv
        cd $repo_root; or exit 1
    case open close run
    case '*'
        usage_error "cluster.fish deploy | up | run -- <command> | open | close | down"
end

source $here/lifecycle/state.fish; or exit 1
if test $subcommand = run
    source $here/lifecycle/hold.fish; or exit 1
    cluster_run $argv
else
    require_no_arguments "cluster.fish $subcommand" $argv
    switch $subcommand
        case deploy
            source $here/lifecycle/tunnel.fish; or exit 1
            source $here/lifecycle/deploy.fish; or exit 1
            cluster_deploy
        case up
            source $here/lifecycle/up.fish; or exit 1
            cluster_up
        case down
            source $here/lifecycle/down.fish; or exit 1
            cluster_down
        case open close
            source $here/lifecycle/hold.fish; or exit 1
            cluster_$subcommand
    end
end
