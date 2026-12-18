#!/usr/bin/env fish
# The prod cluster hsl-prod on netcup-hsl, beside nonprod's (cluster.fish). Flux in it applies the
# releases that the publish job of .github/workflows/gate.yml pushes to ghcr.io, so nothing here
# deploys one.
#
#   fish scripts/cluster/prod.fish bootstrap   create or repair the cluster and the server's front proxy
#                                              on ports 80 and 443, make the history store's keys and
#                                              install Flux; safe to run again
#
# Exit status 2 for bad usage, otherwise 0 or 1. What `bootstrap` does and what was tried is written
# at the top of lifecycle/prod_bootstrap.fish.

# Both absolute: `bootstrap` changes to the repository root before it sources the rest.
set -l here (path resolve (status dirname))
set -g prod_cli (path resolve (status filename))
source $here/command_line.fish; or exit 1

set -l subcommand $argv[1]
set -e argv[1]
switch "$subcommand"
    case bootstrap
        require_no_arguments "prod.fish bootstrap" $argv
        ensure_tools $prod_cli kubectl kustomize yq -- $subcommand
        cd $repo_root; or exit 1
    case '*'
        usage_error "prod.fish bootstrap"
end

source $here/lifecycle/state.fish; or exit 1
source $here/lifecycle/tunnel.fish; or exit 1
source $here/lifecycle/k3d_cluster.fish; or exit 1
source $here/lifecycle/history_store.fish; or exit 1
source $here/lifecycle/front_proxy.fish; or exit 1
source $here/lifecycle/prod_bootstrap.fish; or exit 1
prod_bootstrap
