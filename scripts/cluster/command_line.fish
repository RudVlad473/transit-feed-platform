# The command line of the entry points cluster.fish and prod.fish: usage errors. Source this file; it is
# not run. The tools mise.toml pins come from the mise task that runs the entry point.

set -g repo_root (path resolve (status dirname)/../..)
set -g cluster_cli $repo_root/scripts/cluster/cluster.fish

function usage_error --argument-names usage
    echo "usage: $usage" >&2
    exit 2
end

function require_no_arguments --argument-names usage
    test (count $argv) -eq 1; or usage_error "$usage (no argument)"
end
