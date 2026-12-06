# Open and close the local k3d cluster hsl by unpausing and pausing its two containers. Source
# this file; it is not run. A paused node uses no CPU and keeps its memory and state. Nothing here
# starts a stopped cluster or creates an absent one: that is cluster.fish up. Kubernetes is reached
# through the node's own kubectl, so no mise is needed.
#
# Every git worktree shares the one cluster, so the lock and marker files live in the common git
# directory, in $cluster_state_dir:
#   cluster-users.lock       held shared (flock) by whoever is using the cluster
#   cluster-transition.lock  held exclusively while containers are paused or unpaused
#   cluster-hold             marker file: do not pause
#   cluster-test-mode.lock   held exclusively by whoever may change which broker the ingest reads:
#                            test_mode.fish run, test_mode.fish enter, test_mode.fish leave and
#                            cluster.fish up. Only ever tried without blocking: a second one is refused.
#                            Test mode left on holds no lock; wait_healthy recognises it.
# Lock order: the users lock first, then the test-mode lock, then the transition lock. The closer and
# cluster.fish down take the users lock exclusively and only ever try it without blocking. fish cannot
# keep a lock on a file descriptor of its own, so a locked step is a second fish, started under flock,
# that sources this file (run_holding_test_mode_lock starts a whole script instead).
#
# Tested by hand against the real cluster, with pauses of minutes; the stopped state through
# cluster.fish down and by stopping the load balancer container alone. Health in test mode, after a
# pause, too. Health with the refinement processor scaled to zero: refused (a stream that carries only the
# backlog). Not tested: pauses of hours, Windows sleep, a reboot, a real 300 s health timeout, a processor that stalls while running, an
# open and a close run concurrently.

set -g cluster_script (status filename)
set -g cluster_nodes k3d-hsl-server-0 k3d-hsl-serverlb
set -g cluster_console_url http://127.0.0.1:18473
set -g cluster_stream_url $cluster_console_url/api/v1/vehicle-positions/stream
set -g cluster_stream_probe_seconds 10
set -g cluster_health_limit 300
# Operator 9000 and vehicle 00000 on a Warmup headsign: a report no HSL vehicle sends. In test mode its
# Vehicle is drawn on the map, at the warm-up's coordinates.
set -g cluster_warmup_topic /hfp/v2/journey/ongoing/vp/bus/9000/00000/1069/1/Warmup/00:00/0
# Which of the two warm-up latitudes the next probe publishes.
set -g cluster_warmup_turn 0

set -l git_dir (git -C (status dirname) rev-parse --path-format=absolute --git-common-dir)
or begin
    echo "cannot find the git directory that holds the cluster's lock files" >&2
    return 1
end
set -g cluster_state_dir $git_dir/hsl-cluster
set -g cluster_users_lock $cluster_state_dir/cluster-users.lock
set -g cluster_transition_lock $cluster_state_dir/cluster-transition.lock
set -g cluster_hold_file $cluster_state_dir/cluster-hold
set -g cluster_test_mode_lock $cluster_state_dir/cluster-test-mode.lock
mkdir -p $cluster_state_dir; or return 1

# Run a fish script holding the test-mode lock exclusively and return its status; 1 when the lock is
# taken, and then the script is not run. flock ignores INT and TERM, so the lock is held until the
# script has really ended, and the calling shell waits for it (as cluster.fish run does). -o keeps
# the lock out of the script's children. Usage: run_holding_test_mode_lock <script> [args...]
function run_holding_test_mode_lock
    function _wait_for_locked_script --on-signal INT --on-signal TERM
    end
    # 213 is flock's own status here for "the lock is taken"; the wrapped command of
    # test_mode.fish run passes its status through, so it must be one nothing else uses
    env --ignore-signal=INT,TERM flock -n -x -E 213 -o $cluster_test_mode_lock \
        env --default-signal=INT,TERM fish --no-config $argv
    set -l result $status
    if test $result -eq 213
        echo "refused: the test-mode lock is held (a test run, a deploy, or entering or leaving test mode)" >&2
        return 1
    end
    return $result
end

# Print open, paused, mixed (one running, one paused), stopped or absent (a container is missing).
function cluster_state
    if not docker info >/dev/null 2>&1
        echo "docker does not answer; start Docker first" >&2
        return 1
    end
    set -l states
    for node in $cluster_nodes
        set -l found (docker ps --all --filter name="^$node\$" --format '{{.State}}')
        or begin
            echo "docker ps failed for $node" >&2
            return 1
        end
        test -n "$found"; or set found absent
        set -a states $found
    end
    if contains absent $states
        echo absent
    else if string match -qvr '^(running|paused)$' -- $states
        echo stopped
    else if not contains paused $states
        echo open
    else if not contains running $states
        echo paused
    else
        echo mixed
    end
end

# Unpause whichever containers are paused. Call open_nodes, which holds the transition lock.
function _open_nodes_locked
    set -l state (cluster_state); or return 1
    switch $state
        case stopped absent
            echo "cluster hsl is $state; run fish scripts/cluster/cluster.fish up" >&2
            return 1
    end
    # the server node comes first in $cluster_nodes, so it is awake before the load balancer
    for node in $cluster_nodes
        set -l node_state (docker inspect -f '{{.State.Status}}' $node); or return 1
        if test "$node_state" = paused
            docker unpause $node >/dev/null; or return 1
            echo "unpaused $node"
        end
    end
end

function open_nodes
    flock $cluster_transition_lock fish --no-config -c 'source $argv[1]; and _open_nodes_locked' $cluster_script
end

# Publish one report at the given latitude to the test broker, which only test mode has. The tst has
# milliseconds like HSL's. The refinement processor drops a position equal to the Vehicle's last kept one
# within 3 s, so the caller alternates the latitude between turns.
function publish_test_warmup
    set -l now (date -u +%Y-%m-%dT%H:%M:%S.%3NZ)
    timeout 30 docker exec k3d-hsl-server-0 kubectl -n hsl-platform exec deploy/mosquitto -- \
        mosquitto_pub -h localhost -q 1 -t $cluster_warmup_topic \
        -m '{"VP":{"tst":"'$now'","lat":'$argv[1]',"long":24.9400}}'
end

# Whether the ingest Deployment's ConfigMap says TEST_ENVIRONMENT is true. Status 1 also when it
# cannot be read.
function ingest_in_test_mode
    set -l kubectl timeout 30 docker exec k3d-hsl-server-0 kubectl -n hsl-platform
    set -l config_map ($kubectl get deploy hfp-feed-ingest \
        -o 'jsonpath={.spec.template.spec.containers[0].envFrom[0].configMapRef.name}' 2>/dev/null)
    or return 1
    test -n "$config_map"; or return 1
    set -l value ($kubectl get configmap $config_map -o 'jsonpath={.data.TEST_ENVIRONMENT}' 2>/dev/null)
    or return 1
    string match -qi true -- $value
end

# Open the console's stream for one probe and succeed when a vehicle-position event arrives on it. A
# vehicle-backlog frame does not count: it is what the console already holds, minutes old, and arrives
# with no processor running. In test mode nothing publishes by itself, so a warm-up report is published
# once the stream is open (a second after, in a job of its own): the report goes broker, ingest, Kafka,
# processor, Kafka, console. The mode is asked on every probe, because a deploy may change it.
function cluster_stream_carries_position
    set -g cluster_warmup_turn (math 1 - $cluster_warmup_turn)
    set -l latitude 60.1700
    test $cluster_warmup_turn -eq 1; and set latitude 60.1701
    set -l publisher
    if ingest_in_test_mode
        begin
            sleep 1
            publish_test_warmup $latitude >/dev/null 2>&1
        end &
        set publisher $last_pid
    end
    # string -q ends at the first match and curl dies of the broken pipe on its next write
    curl -sN --max-time $cluster_stream_probe_seconds $cluster_stream_url 2>/dev/null \
        | string match -rq '^event: ?vehicle-position$'
    set -l found $pipestatus[-1]
    test -z "$publisher"; or wait $publisher
    return $found
end

# Healthy means the console answers and, within one probe, its stream carries a vehicle-position event.
# That needs the whole path to run, ingest and processor included: a topic that merely grows (what this
# checked before) stayed green with the processor stopped. Pod status is not used: right after an
# unpause it is the status from before the pause.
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
    timeout 30 docker exec k3d-hsl-server-0 kubectl get pods -A -o wide >&2
    timeout 30 docker exec k3d-hsl-server-0 kubectl get events -A --field-selector type=Warning --sort-by=.lastTimestamp >&2
    return 1
end

# Remove the hold marker. Another close may remove it first, which counts as success.
function remove_hold
    if test -e $cluster_hold_file
        set -l failure (trash-put $cluster_hold_file 2>&1)
        or if test -e $cluster_hold_file
            printf '%s\n' $failure >&2
            return 1
        end
    end
end

# Pause the running containers unless a hold exists. Call close_if_unused, which holds both locks.
function _close_nodes_locked
    if test -e $cluster_hold_file
        echo "held: cluster hsl stays open until fish scripts/cluster/cluster.fish close"
        return 0
    end
    set -l state (cluster_state); or return 1
    switch $state
        case absent
            echo "cluster hsl is absent, nothing to pause"
            return 0
        case stopped
            # pausing the container that still runs would leave a mix that no script repairs
            echo "cluster hsl is stopped, nothing paused"
            return 0
    end
    for node in $cluster_nodes
        set -l node_state (docker inspect -f '{{.State.Status}}' $node); or return 1
        if test "$node_state" = running
            docker pause $node >/dev/null; or return 1
        end
    end
    echo "paused: cluster hsl is closed"
end

# Close the cluster when nobody uses it. Status 0 whether it was paused, is held or is in use.
function close_if_unused
    # 75 is flock's own status here for "the users lock is taken"
    flock -n -x -E 75 $cluster_users_lock \
        flock $cluster_transition_lock \
        fish --no-config -c 'source $argv[1]; and _close_nodes_locked' $cluster_script
    set -l result $status
    if test $result -eq 75
        echo "in use: cluster hsl stays open while another command uses it"
        return 0
    end
    return $result
end
