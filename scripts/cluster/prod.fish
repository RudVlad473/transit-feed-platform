#!/usr/bin/env fish
# The prod cluster hsl-prod on netcup-hsl, beside nonprod's (cluster.fish). Flux in it applies the
# releases that the publish job of .github/workflows/gate.yml pushes to ghcr.io, so nothing here
# deploys one.
#
#   fish scripts/cluster/prod.fish bootstrap               create or repair the cluster and the server's
#                                                          front proxy on ports 80 and 443, make the history
#                                                          store's keys and install Flux; safe to run again
#   fish scripts/cluster/prod.fish status                  the release Flux pulled, how far each stage got,
#                                                          and the pods with readiness, restarts and UID
#   fish scripts/cluster/prod.fish metric <query> [time]   one Prometheus instant query, now or at that time,
#                                                          one line per series
#   fish scripts/cluster/prod.fish store -- <command> [args]  run a command with the history store's addresses
#                                                          and admin keys
#
# Run it through the mise tasks (`mise run prod:status`), which put the pinned tools on PATH.
#
# Exit status 2 for bad usage, otherwise 0 or 1: `status` 1 when the release or the pods cannot be read,
# `metric` 1 also when the query matches no series; `store` exits with the command's status, and 1 when the
# store cannot be reached and the command did not run. What `bootstrap` and `store` do and what was tried is
# written at the top of their files in lifecycle/. `status` and `metric` only read (inspect/readings.fish):
# they take no lock. `store` takes none either and changes nothing itself, but its command holds the admin
# keys of a history that has no backup.

# Both absolute: `bootstrap` changes to the repository root before it sources the rest.
set -l here (path resolve (status dirname))
set -g prod_cli (path resolve (status filename))
source $here/command_line.fish; or exit 1

set -l subcommand $argv[1]
set -e argv[1]
switch "$subcommand"
    case bootstrap
        require_no_arguments "prod.fish bootstrap" $argv
        cd $repo_root; or exit 1
    case status
        require_no_arguments "prod.fish status" $argv
    case store
        test (count $argv) -ge 2; and test "$argv[1]" = --
        or usage_error "prod.fish store -- <command> [args...]"
        # inspect/history.sql reads the attach file by its path from the repository root
        cd $repo_root; or exit 1
    case metric
        set -l usage "prod.fish metric <query> [time] (quote a query that has spaces; a time is 1797840000, 2026-12-21T08:00:00Z or 2026-12-21T10:00:00+02:00)"
        contains -- (count $argv) 1 2; or usage_error $usage
        # Prometheus answers an empty time with the value of now (tried 2026-12-24), so the form is checked here.
        # No test holds that: it is Prometheus's behaviour, seen only against a running one.
        if set -q argv[2]
            string match -qr '^([0-9]+(\.[0-9]+)?|[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]+)?(Z|[+-][0-9]{2}:[0-9]{2}))$' -- $argv[2]
            or usage_error $usage
        end
    case '*'
        usage_error "prod.fish bootstrap | status | metric <query> [time] | store -- <command>"
end

source $here/lifecycle/state.fish; or exit 1
source $here/lifecycle/tunnel.fish; or exit 1
# Only `bootstrap` loads the files whose functions change prod.
if test $subcommand = bootstrap
    source $here/lifecycle/k3d_cluster.fish; or exit 1
    source $here/lifecycle/history_store.fish; or exit 1
    source $here/lifecycle/front_proxy.fish; or exit 1
    source $here/lifecycle/prod_bootstrap.fish; or exit 1
    prod_bootstrap
else if test $subcommand = store
    # stdout is the command's, so the tunnel's message goes to stderr
    tunnel_open >&2; or exit 1
    source $here/lifecycle/store.fish; or exit 1
    run_with_history_store $prod_context $argv[2..-1]
else
    # the reading is the output, so the tunnel's message goes to stderr
    tunnel_open >&2; or exit 1
    source $here/inspect/readings.fish; or exit 1
    if test $subcommand = status
        # a release that cannot be read does not hide the pods
        cluster_release $prod_context
        set -l release_read $status
        cluster_status $prod_context; and test $release_read -eq 0
    else
        cluster_metric $prod_context $argv
    end
end
