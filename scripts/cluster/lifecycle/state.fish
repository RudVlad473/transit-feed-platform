# What the commands on the clusters share: their names, nonprod's ports and the one lock. Source this
# file; it is not run. The health probe is health.fish.
#
# Every git worktree shares the clusters, so the lock file lives in the common git directory, in
# $cluster_state_dir. cluster.lock is held by every command that changes a cluster or tests against
# it, except `cluster.fish live-feed off`, which must work meanwhile, and what `store`'s command
# writes. It is only tried, never waited for: a second one is refused.
#
# The ports are project.toml's `[nonprod]` table, the one place the scripts of both languages read
# them from.
#
# Tried against the cluster: the lock held; a deploy and a run with the ports read from project.toml.
# Not tried: a server reboot, a processor that stalls while running.

set -g cluster_script (status filename)
# The one place each cluster's kubeconfig context is named for the scripts.
set -g cluster_context hsl-nonprod
set -g prod_context hsl-prod
# The one place the namespace of the platform is named for the scripts.
set -g cluster_namespace hsl-platform
set -g cluster_project_file (path resolve (status dirname)/../../../project.toml)

# A port of project.toml's [nonprod] table. Usage: read_nonprod_port <key>
function read_nonprod_port --argument-names key
    set -l port (yq -p toml -oy ".nonprod.$key" $cluster_project_file)
    if not string match -qr '^[0-9]+$' -- $port
        echo "$cluster_project_file has no [nonprod] $key port" >&2
        return 1
    end
    echo $port
end

set -g cluster_console_port (read_nonprod_port console_port); or return 1
set -g cluster_broker_port (read_nonprod_port test_broker_port); or return 1
set -g cluster_console_url http://127.0.0.1:$cluster_console_port
set -g cluster_stream_url $cluster_console_url/api/v1/vehiclePositions:stream
set -g cluster_page_port (read_nonprod_port page_port); or return 1

# What the tunnel reaches is console-server, an API: the console's page is served from elsewhere.
function print_console_addresses
    echo "api: $cluster_console_url (console-server; a browser that opens it is led to nonprod's page)"
    echo "the working tree's page: pnpm --dir services/console-client run preview, then http://127.0.0.1:$cluster_page_port"
end

set -l git_dir (git -C (status dirname) rev-parse --path-format=absolute --git-common-dir)
or begin
    echo "cannot find the git directory that holds the cluster's lock file" >&2
    return 1
end
set -g cluster_state_dir $git_dir/hsl-cluster
set -g cluster_lock $cluster_state_dir/cluster.lock
mkdir -p $cluster_state_dir; or return 1

# fish cannot hold a lock itself, so a command that needs it starts its entry point again under flock:
# the first call runs it and exits with its status, and the call inside the locked run returns.
# Usage: hold_cluster_lock <entry point> <its arguments>...
function hold_cluster_lock --argument-names script
    if not set -q HSL_HOLDS_CLUSTER_LOCK
        set -lx HSL_HOLDS_CLUSTER_LOCK 1
        run_holding_cluster_lock $script $argv[2..-1]
        exit $status
    end
    # Not passed on: a `cluster.fish run` started by the command takes the lock like any other.
    set -e HSL_HOLDS_CLUSTER_LOCK
end

# Run a fish script holding the cluster lock exclusively and return its status; 1 when the lock is
# taken, and then the script is not run. flock ignores INT and TERM, so the lock is held until the
# script has really ended, and the calling shell waits for it. -o keeps the lock out of the script's
# children, so a process it leaves behind (the tunnel) does not hold the lock.
# Usage: run_holding_cluster_lock <script> [args...]
function run_holding_cluster_lock
    # A handler, even an empty one, stops fish from dying of the signal before the script has ended.
    function _wait_for_locked_script --on-signal INT --on-signal TERM
    end
    # 213 is flock's own status here for "the lock is taken"; `cluster.fish run` passes its command's
    # status through, so it must be one nothing else uses
    env --ignore-signal=INT,TERM flock -n -x -E 213 -o $cluster_lock \
        env --default-signal=INT,TERM fish --no-config $argv
    set -l result $status
    if test $result -eq 213
        echo "refused: the cluster lock is held (a deploy or a test run)" >&2
        return 1
    end
    return $result
end
