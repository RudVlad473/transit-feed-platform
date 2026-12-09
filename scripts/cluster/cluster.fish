#!/usr/bin/env fish
# The nonprod cluster hsl on netcup-hsl: always on, always in test mode, reached through an SSH tunnel.
#
#   fish scripts/cluster/cluster.fish deploy                   deploy the working tree
#   fish scripts/cluster/cluster.fish run -- <command> [args]  run a command against it
#   fish scripts/cluster/cluster.fish open                     open the tunnel, leave it open, print the console URL
#   fish scripts/cluster/cluster.fish close                    close the tunnel
#   fish scripts/cluster/cluster.fish status                   list the pods, and name those replaced or restarted since the last status
#
# Exit status 2 for bad usage; `run` exits with the command's status, and 1 when the setup failed and
# the command did not run; otherwise 0 or 1. What `deploy` and `run` do and what was tried is written
# at the top of their files in lifecycle/. `status` only reads (inspect/readings.fish): it takes no lock
# and works while a deploy runs and while the cluster is unhealthy.

set -l here (status dirname)
source $here/command_line.fish; or exit 1

set -l subcommand $argv[1]
set -e argv[1]
switch "$subcommand"
    case deploy
        ensure_tools (status filename) kubectl kustomize skaffold yq -- $subcommand $argv
        cd $repo_root; or exit 1
    case run status
        # no cd: the command runs from the caller's directory
        ensure_tools (status filename) kubectl -- $subcommand $argv
    case open close
    case '*'
        usage_error "cluster.fish deploy | run -- <command> | open | close | status"
end

source $here/lifecycle/state.fish; or exit 1
source $here/lifecycle/tunnel.fish; or exit 1
if test $subcommand = run
    source $here/lifecycle/run.fish; or exit 1
    cluster_run $argv
else
    require_no_arguments "cluster.fish $subcommand" $argv
    switch $subcommand
        case deploy
            source $here/lifecycle/deploy.fish; or exit 1
            cluster_deploy
        case open
            tunnel_open; or exit 1
            echo "console: $cluster_console_url"
        case close
            tunnel_close
        case status
            # the readings are the output, so the tunnel's message goes to stderr
            tunnel_open >&2; or exit 1
            source $here/inspect/readings.fish; or exit 1
            cluster_status
    end
end
