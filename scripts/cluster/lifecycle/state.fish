# What the commands on the nonprod cluster share: its names, the one lock and the health probe.
# Source this file; it is not run.
#
# Every git worktree shares the one cluster, so the lock file lives in the common git directory, in
# $cluster_state_dir. cluster.lock is held exclusively by `cluster.fish deploy` and by `cluster.fish
# run`, so a deploy never changes the cluster under a test run. It is only tried, never waited for: a
# second one is refused. `open` and `close` do not take it.
#
# Tried against the cluster: health with a warm-up report; no report on the stream (a warm-up on a
# topic the ingest does not read); the lock held. Not tried: a server reboot, a processor that stalls
# while running.

set -g cluster_script (status filename)
# The one place the kubeconfig context is named for the scripts; tests/browser/drivers/event-log.ts names it too.
set -g cluster_context hsl-nonprod
set -g cluster_console_url http://127.0.0.1:18473
set -g cluster_stream_url $cluster_console_url/api/v1/vehicle-positions/stream
set -g cluster_stream_probe_seconds 10
set -g cluster_health_limit 300
# Operator 9000 and vehicle 00000 on a Warmup headsign: a report no HSL vehicle sends. Its Vehicle is
# drawn on the map, at the warm-up's coordinates.
set -g cluster_warmup_topic /hfp/v2/journey/ongoing/vp/bus/9000/00000/1069/1/Warmup/00:00/0
# Which of the two warm-up latitudes the next probe publishes.
set -g cluster_warmup_turn 0

set -l git_dir (git -C (status dirname) rev-parse --path-format=absolute --git-common-dir)
or begin
    echo "cannot find the git directory that holds the cluster's lock file" >&2
    return 1
end
set -g cluster_state_dir $git_dir/hsl-cluster
set -g cluster_lock $cluster_state_dir/cluster.lock
mkdir -p $cluster_state_dir; or return 1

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

# Publish one report at the given latitude to the test broker. The tst has milliseconds like HSL's. The
# refinement processor drops a position equal to the Vehicle's last kept one within 3 s, so the caller
# alternates the latitude between turns.
function publish_test_warmup
    set -l now (date -u +%Y-%m-%dT%H:%M:%S.%3NZ)
    timeout 30 kubectl --context $cluster_context -n hsl-platform exec deploy/mosquitto -- \
        mosquitto_pub -h localhost -q 1 -t $cluster_warmup_topic \
        -m '{"VP":{"tst":"'$now'","lat":'$argv[1]',"long":24.9400}}'
end

# Open the console's stream for one probe and succeed when a vehicle-position event arrives on it. A
# vehicle-backlog frame does not count: it is what the console already holds, minutes old, and arrives
# with no processor running. Nonprod is always in test mode, where nothing publishes by itself, so a
# warm-up report is published a second after the stream is opened: the report goes broker, ingest,
# Kafka, processor, Kafka, console. The publisher is a fish of its own, because fish runs a
# `begin ... end &` block in the foreground, which published before the stream was open.
function cluster_stream_carries_position
    set -g cluster_warmup_turn (math 1 - $cluster_warmup_turn)
    set -l latitude 60.1700
    test $cluster_warmup_turn -eq 1; and set latitude 60.1701
    fish --no-config -c 'sleep 1; source $argv[1]; and publish_test_warmup $argv[2]' \
        $cluster_script $latitude >/dev/null 2>&1 &
    set -l publisher $last_pid
    # string -q ends at the first match and curl dies of the broken pipe on its next write
    curl -sN --max-time $cluster_stream_probe_seconds $cluster_stream_url 2>/dev/null \
        | string match -rq '^event: ?vehicle-position$'
    set -l found $pipestatus[-1]
    wait $publisher
    return $found
end

# Healthy means the console answers and, within one probe, its stream carries a vehicle-position event.
# That needs the whole path to run, ingest and processor included: a topic that merely grows (what this
# checked once) stayed green with the processor stopped. Pod status is not used: right after a restart
# of the server it can be the status from before.
function wait_healthy
    set -l started (date +%s)
    set -l deadline (math $started + $cluster_health_limit)
    set -l console no
    set -l stream "not probed"
    echo "waiting for the console and for a vehicle-position event on its stream (limit $cluster_health_limit s)"
    while test (date +%s) -lt $deadline
        set console no
        set stream "not probed"
        curl -fsS -o /dev/null --max-time 5 $cluster_console_url 2>/dev/null; and set console yes
        if test $console = yes
            if cluster_stream_carries_position
                echo "healthy after "(math (date +%s) - $started)" s (a vehicle-position event reached the console stream)"
                return 0
            end
            set stream "no event in the last probe"
        end
        sleep 2
    end
    echo "cluster hsl is not healthy after $cluster_health_limit s (console answered: $console, its stream: $stream)" >&2
    timeout 30 kubectl --context $cluster_context get pods -A -o wide >&2
    timeout 30 kubectl --context $cluster_context get events -A --field-selector type=Warning --sort-by=.lastTimestamp >&2
    echo "deploy again with: fish scripts/cluster/cluster.fish deploy" >&2
    return 1
end
