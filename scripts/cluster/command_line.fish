# What the entry points cluster.fish and test_mode.fish share. Source this file; it is not run.

set -g repo_root (path resolve (status dirname)/../..)
set -g cluster_cli $repo_root/scripts/cluster/cluster.fish
set -g test_mode_cli $repo_root/scripts/cluster/test_mode.fish

function usage_error --argument-names usage
    echo "usage: $usage" >&2
    exit 2
end

function require_no_arguments --argument-names usage
    test (count $argv) -eq 1; or usage_error "$usage (no argument)"
end

# k3d, kubectl and kustomize are pinned in mise.toml and are not on PATH outside `mise exec`: when
# one is missing, run the entry point again under it, once. Usage: ensure_tools <entry point>
# <tool>... -- <the entry point's arguments>.
function ensure_tools --argument-names entry_point
    set -l rest $argv[2..-1]
    set -l split (contains -i -- -- $rest)
    set -l tools $rest[1..(math $split - 1)]
    set -l arguments $rest[(math $split + 1)..-1]
    for tool in $tools
        if not command -q $tool; and command -q mise; and not set -q HSL_UNDER_MISE
            set -lx HSL_UNDER_MISE 1
            exec mise exec -- fish $entry_point $arguments
        end
    end
end

function require_tools
    for tool in $argv
        if not command -q $tool
            echo "$tool is not on PATH (see mise.toml)" >&2
            exit 1
        end
    end
end
