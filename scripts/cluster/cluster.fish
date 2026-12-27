#!/usr/bin/env fish
# The nonprod cluster hsl on netcup-hsl: always on, reached through an SSH tunnel. It reads the test
# broker unless the flag `live-feed` is on.
#
#   fish scripts/cluster/cluster.fish deploy                   deploy the working tree
#   fish scripts/cluster/cluster.fish deploy-page              put the last commit's console page on its Vercel address
#   fish scripts/cluster/cluster.fish run -- <command> [args]  run a command against it, with live-feed off
#   fish scripts/cluster/cluster.fish run-upkeep <YYYY-MM-DD>  run the history upkeep once on nonprod for a past day, print its log
#   fish scripts/cluster/cluster.fish open                   open the tunnel and Flipt's page, leave both open, print their URLs
#   fish scripts/cluster/cluster.fish close                    close both
#   fish scripts/cluster/cluster.fish status                   list the pods with readiness, restarts and UID
#   fish scripts/cluster/cluster.fish metric <query>           one Prometheus instant query, one line per series
#   fish scripts/cluster/cluster.fish stream <seconds>         the console's live stream for that many seconds
#   fish scripts/cluster/cluster.fish store -- <command> [args]  run a command with the history store's addresses and admin keys
#   fish scripts/cluster/cluster.fish live-feed on <minutes>  turn live-feed on for 1 to 1500 minutes, with an off-timer on the server
#   fish scripts/cluster/cluster.fish live-feed off          turn live-feed off and remove its off-timer
#
# Run it through the mise tasks (`mise run nonprod:deploy`), which put the pinned tools on PATH.
#
# Exit status 2 for bad usage (`run-upkeep` also for a date it refuses); `run` and `store` exit with the
# command's status, and 1 when the setup failed and the command did not run; `run-upkeep` with 0 when its
# Job completed and 1 when it failed; `live-feed` with 0 only when the flag, the off-timer and the
# ingest's broker are as asked; otherwise 0 or 1. What `deploy`, `run`, `store` and `live-feed` do and
# what was tried is written at the top of their files in lifecycle/. `live-feed on` takes the cluster
# lock, `live-feed off` does not. `status`, `metric` and `stream` only read
# (inspect/readings.fish): they take no lock and work while a deploy runs and while the cluster is
# unhealthy. `store` takes no lock either, though its command may write. `deploy-page` touches no cluster:
# it takes no lock and opens no tunnel.

# Absolute: `deploy` changes to the repository root before it sources the rest.
set -l here (path resolve (status dirname))
source $here/command_line.fish; or exit 1

set -l subcommand $argv[1]
set -e argv[1]
switch "$subcommand"
    case deploy deploy-page
        cd $repo_root; or exit 1
    case run status open close
        # no cd: `run`'s command runs from the caller's directory
    case live-feed
        # An upper limit, so a mistyped number is still a bound: one UTC day with an hour to spare.
        if test "$argv[1]" = on
            test (count $argv) -eq 2; and string match -qr '^[1-9][0-9]{0,3}$' -- $argv[2]; and test $argv[2] -le 1500
        else
            test (count $argv) -eq 1; and test "$argv[1]" = off
        end
        or usage_error "cluster.fish live-feed on <minutes> | off (whole minutes, 1 to 1500)"
    case store
        test (count $argv) -ge 2; and test "$argv[1]" = --
        or usage_error "cluster.fish store -- <command> [args...]"
        # inspect/history.sql reads the attach file by its path from the repository root
        cd $repo_root; or exit 1
    case run-upkeep
        test (count $argv) -eq 1; or usage_error "cluster.fish run-upkeep <YYYY-MM-DD>"
    case metric
        test (count $argv) -eq 1; or usage_error "cluster.fish metric <query> (one argument: quote a query that has spaces)"
    case stream
        test (count $argv) -eq 1; and string match -qr '^[1-9][0-9]*$' -- $argv[1]
        or usage_error "cluster.fish stream <seconds> (a whole number, 1 or more)"
    case '*'
        usage_error "cluster.fish deploy | deploy-page | run -- <command> | run-upkeep <YYYY-MM-DD> | open | close | status | metric <query> | stream <seconds> | store -- <command> | live-feed on <minutes> | live-feed off"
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
else if test $subcommand = store
    # stdout is the command's, so the tunnel's message goes to stderr
    tunnel_open >&2; or exit 1
    source $here/lifecycle/store.fish; or exit 1
    run_with_history_store $cluster_context $argv[2..-1]
else if test $subcommand = live-feed
    source $here/lifecycle/feed_flag.fish; or exit 1
    source $here/lifecycle/live_feed.fish; or exit 1
    cluster_live_feed $argv
else if contains -- $subcommand status metric stream
    test $subcommand = status; and require_no_arguments "cluster.fish status" $argv
    # the reading is the output, so the tunnel's message goes to stderr
    tunnel_open >&2; or exit 1
    source $here/inspect/readings.fish; or exit 1
    if test $subcommand = stream
        cluster_stream $argv
    else
        cluster_$subcommand $cluster_context $argv
    end
else
    require_no_arguments "cluster.fish $subcommand" $argv
    switch $subcommand
        case deploy
            source $here/lifecycle/deploy.fish; or exit 1
            cluster_deploy
        case deploy-page
            source scripts/checks/secret_scan.fish; or exit 1
            source $here/lifecycle/deploy_page.fish; or exit 1
            cluster_deploy_page
        case open
            tunnel_open; or exit 1
            print_console_addresses
            flag_forward_open; or exit 1
            echo "flag service: $cluster_flag_url"
        case close
            flag_forward_close
            set -l forward_closed $status
            tunnel_close; and test $forward_closed -eq 0
    end
end
