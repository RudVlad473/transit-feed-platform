#!/usr/bin/env fish
# The nonprod cluster hsl on netcup-hsl: always on, reached through an SSH tunnel. It reads the test
# broker unless the flag `live-feed` is on.
#
#   fish scripts/cluster/cluster.fish deploy                   deploy the working tree
#   fish scripts/cluster/cluster.fish run -- <command> [args]  run a command against it, with live-feed off
#   fish scripts/cluster/cluster.fish run-upkeep <YYYY-MM-DD>  run the history upkeep once on nonprod for a past day, print its log
#   fish scripts/cluster/cluster.fish open                   open the tunnel and Flipt's page, leave both open, print their URLs
#   fish scripts/cluster/cluster.fish close                    close both
#   fish scripts/cluster/cluster.fish status                   list the pods, and name those replaced or restarted since the last status
#   fish scripts/cluster/cluster.fish metric <query>           one Prometheus instant query, one line per series
#   fish scripts/cluster/cluster.fish stream <seconds>         the console's live stream for that many seconds
#
# Exit status 2 for bad usage (`run-upkeep` also for a date it refuses); `run` exits with the command's
# status, and 1 when the setup failed and the command did not run; `run-upkeep` with 0 when its Job
# completed and 1 when it failed; otherwise 0 or 1. What `deploy` and `run` do and what was tried is written
# at the top of their files in lifecycle/. `status`, `metric` and `stream` only read
# (inspect/readings.fish): they take no lock and work while a deploy runs and while the cluster is
# unhealthy.

# Both absolute: `deploy` changes to the repository root before it sources the rest.
set -l here (path resolve (status dirname))
set -l entry_point (path resolve (status filename))
source $here/command_line.fish; or exit 1

set -l subcommand $argv[1]
set -e argv[1]
switch "$subcommand"
    case deploy
        ensure_tools $entry_point kubectl kustomize skaffold yq -- $subcommand $argv
        cd $repo_root; or exit 1
    case run status
        # no cd: the command runs from the caller's directory
        ensure_tools $entry_point kubectl yq -- $subcommand $argv
    case run-upkeep
        test (count $argv) -eq 1; or usage_error "cluster.fish run-upkeep <YYYY-MM-DD>"
        ensure_tools $entry_point kubectl yq -- $subcommand $argv
    case metric
        test (count $argv) -eq 1; or usage_error "cluster.fish metric <query> (one argument: quote a query that has spaces)"
        ensure_tools $entry_point kubectl yq -- $subcommand $argv
    case stream
        test (count $argv) -eq 1; and string match -qr '^[1-9][0-9]*$' -- $argv[1]
        or usage_error "cluster.fish stream <seconds> (a whole number, 1 or more)"
        ensure_tools $entry_point yq -- $subcommand $argv
    case open close
        ensure_tools $entry_point kubectl yq -- $subcommand $argv
    case '*'
        usage_error "cluster.fish deploy | run -- <command> | run-upkeep <YYYY-MM-DD> | open | close | status | metric <query> | stream <seconds>"
end

source $here/lifecycle/state.fish; or exit 1
source $here/lifecycle/health.fish; or exit 1
source $here/lifecycle/tunnel.fish; or exit 1
if test $subcommand = run
    source $here/lifecycle/feed_flag.fish; or exit 1
    source $here/lifecycle/run.fish; or exit 1
    cluster_run $argv
else if test $subcommand = run-upkeep
    source $here/lifecycle/upkeep.fish; or exit 1
    cluster_run_upkeep $argv
else if contains -- $subcommand status metric stream
    test $subcommand = status; and require_no_arguments "cluster.fish status" $argv
    # the reading is the output, so the tunnel's message goes to stderr
    tunnel_open >&2; or exit 1
    source $here/inspect/readings.fish; or exit 1
    cluster_$subcommand $argv
else
    require_no_arguments "cluster.fish $subcommand" $argv
    switch $subcommand
        case deploy
            source $here/lifecycle/deploy.fish; or exit 1
            cluster_deploy
        case open
            tunnel_open; or exit 1
            echo "console: $cluster_console_url"
            flag_forward_open; or exit 1
            echo "flag service: $cluster_flag_url"
        case close
            flag_forward_close
            set -l forward_closed $status
            tunnel_close; and test $forward_closed -eq 0
    end
end
