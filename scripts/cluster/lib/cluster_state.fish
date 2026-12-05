# Open and close the local k3d cluster hsl by unpausing and pausing its two containers. Source
# this file; it is not run. A paused node uses no CPU and keeps its memory and state. Nothing here
# starts a stopped cluster or creates an absent one: that is up_cluster.fish. Kubernetes is reached
# through the node's own kubectl, so no mise is needed.
#
# Every git worktree shares the one cluster, so the lock and marker files live in the common git
# directory, in $cluster_state_dir:
#   cluster-users.lock       held shared (flock) by whoever is using the cluster
#   cluster-transition.lock  held exclusively while containers are paused or unpaused
#   cluster-hold             marker file: do not pause
#   cluster-test-mode.lock   held exclusively by whoever may change which broker the ingest reads:
#                            run_stack_tests.fish, enter_test_mode.fish, leave_test_mode.fish and
#                            up_cluster.fish. Only ever tried without blocking: a second one is refused.
#                            Test mode left on holds no lock; wait_healthy recognises it.
# Lock order: the users lock first, then the test-mode lock, then the transition lock. The closer and
# down_cluster.fish take the users lock exclusively and only ever try it without blocking. fish cannot
# keep a lock on a file descriptor of its own, so a locked step is a second fish, started under flock,
# that sources this file (run_holding_test_mode_lock starts a whole script instead).
#
# Tested by hand against the real cluster, with pauses of minutes; the stopped state through
# down_cluster.fish and by stopping the load balancer container alone. Health in test mode, after a
# pause, too. Not tested: pauses of hours, Windows sleep, a reboot, a real 300 s health timeout, an
# offset that stalls while the console answers, an open and a close run concurrently.

set -g cluster_script (status filename)
set -g cluster_nodes k3d-hsl-server-0 k3d-hsl-serverlb
set -g cluster_console_url http://127.0.0.1:18473
set -g cluster_topic hfp.vehicle-position.v1
set -g cluster_health_limit 300
# Operator 9000 and vehicle 00000 on a Warmup headsign: a report no HSL vehicle sends.
set -g cluster_warmup_topic /hfp/v2/journey/ongoing/vp/bus/9000/00000/1069/1/Warmup/00:00/0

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
# script has really ended, and the calling shell waits for it (as with_cluster.fish does). -o keeps
# the lock out of the script's children. Usage: run_holding_test_mode_lock <script> [args...]
function run_holding_test_mode_lock
    function _wait_for_locked_script --on-signal INT --on-signal TERM
    end
    # 213 is flock's own status here for "the lock is taken"; the wrapped command of
    # run_stack_tests.fish passes its status through, so it must be one nothing else uses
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
            echo "cluster hsl is $state; run fish scripts/cluster/lifecycle/up_cluster.fish" >&2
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

# Print the topic's end offset, the last field of kafka-get-offsets.sh, summed over partitions.
function _cluster_end_offset
    set -l lines (timeout 30 docker exec k3d-hsl-server-0 kubectl -n hsl-platform exec hsl-dual-0 -c kafka -- \
        bin/kafka-get-offsets.sh --bootstrap-server localhost:9092 --topic $cluster_topic 2>/dev/null)
    or return 1
    set -l offsets (string match -rg ':([0-9]+)$' -- $lines)
    test (count $offsets) -gt 0; or return 1
    math (string join + -- $offsets)
end

# Publish one report to the test broker, which only test mode has. It carries no coordinates, so
# console-server never draws it.
function publish_test_warmup
    set -l now (date -u +%Y-%m-%dT%H:%M:%SZ)
    timeout 30 docker exec k3d-hsl-server-0 kubectl -n hsl-platform exec deploy/mosquitto -- \
        mosquitto_pub -h localhost -q 1 -t $cluster_warmup_topic -m '{"VP":{"tst":"'$now'"}}'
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

# Healthy means the console answers and the topic's end offset advances between two readings. In test
# mode nothing publishes by itself, so a warm-up report is sent before each reading: healthy still
# means broker to ingest to Kafka works. Pod status is not used: right after an unpause it is the
# status from before the pause.
function wait_healthy
    set -l started (date +%s)
    set -l deadline (math $started + $cluster_health_limit)
    set -l previous
    set -l console no
    echo "waiting for the console and for $cluster_topic to advance (limit $cluster_health_limit s)"
    while test (date +%s) -lt $deadline
        set console no
        curl -fsS -o /dev/null --max-time 5 $cluster_console_url 2>/dev/null; and set console yes
        # asked on every turn: the API may not answer on the first, and a deploy may change the mode
        if ingest_in_test_mode
            publish_test_warmup >/dev/null 2>&1
        end
        set -l offset (_cluster_end_offset)
        if test $console = yes; and test -n "$previous"; and test -n "$offset"; and test $offset -gt $previous
            echo "healthy after "(math (date +%s) - $started)" s (end offset $previous -> $offset)"
            return 0
        end
        set previous $offset
        sleep 2
    end
    echo "cluster hsl is not healthy after $cluster_health_limit s (console answered: $console, last end offset: $previous)" >&2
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
        echo "held: cluster hsl stays open until fish scripts/cluster/lifecycle/close_cluster.fish"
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
