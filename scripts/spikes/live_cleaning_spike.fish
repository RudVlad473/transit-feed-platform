#!/usr/bin/env fish
# SPIKE-06 throwaway (phase 3): one report through PySpark in the cluster. Plan 02 deletes this
# directory.
#
#   fish scripts/cluster/cluster.fish run -- fish scripts/spikes/live_cleaning_spike.fish one
#   fish scripts/cluster/cluster.fish run -- fish scripts/spikes/live_cleaning_spike.fish load
#   fish scripts/cluster/cluster.fish run -- fish scripts/spikes/live_cleaning_spike.fish clean
#
# `one` starts from nothing: it removes what an earlier run left, creates the two spike topics (1
# partition, retention 1 hour and 2 GB, the output one LogAppendTime) and registers their subjects,
# builds and imports refinement-processor:dev, applies the pod, publishes one report through the
# ingest's own code, reads one record from the output topic with kafka-avro-console-consumer and
# fails unless it holds rule_version. It prints `spike-record-ok` on success and leaves the pod,
# topics and subjects in place. `clean` removes them.
#
# `load` is the SPIKE-06 measurement (phase 3 D-10 to D-12, D-23): the same start as `one`, then a
# pod of hfp-feed-ingest:dev replays the first SPIKE_RATE x SPIKE_LOAD_SECONDS lines of the recording
# (1,200 per second for 600 s) into the input topic while the live stack runs. After the replay it
# waits for the job to drain, reads the offsets behind latest at minutes 1, 5 and 10 of the replay
# from the job's progress lines, `memory.peak` inside the job pod and the largest working set
# Prometheus holds for it, and the p95 of (append time of the clean record minus its ingest_time).
# It prints every figure and one line, verdict=PASS, verdict=FALLBACK or verdict=STOP (exit 1), then
# removes what it created. The job's settings come from SPIKE_DRIVER_MEMORY (640m), SPIKE_MASTER
# (local[2]), SPIKE_SHUFFLE_PARTITIONS (1), SPIKE_JAVA_OPTIONS (none), SPIKE_MALLOC_ARENA_MAX
# (unset) and SPIKE_EXTRA_CONF (comma-separated key=value Spark settings); SPIKE_SKIP_BUILD=1 skips
# the build and import, SPIKE_KEEP=1 keeps the pods, topics and subjects.
# Exit status 2 for bad usage, 1 on a failure.

set -g repo_root (path resolve (status dirname)/../..)
cd $repo_root; or exit 1

set -g namespace hsl-platform
set -g input_topic spike.hfp.vehicle-position.v1
set -g output_topic spike.hfp.vehicle-position.clean.v1
set -g clean_schema_file build/spike-clean-vehicle-position.avsc
set -g registry_port 18081
set -g job_pod live-cleaning-spike
set -g job_configmap live-cleaning-spike-job
set -g recording data/hfp-vp-0800.jsonl
set -g load_pod live-cleaning-load

function kc
    kubectl --context k3d-hsl -n $namespace $argv
end

# The value of the environment variable named $argv[1], or $argv[2] when it is unset.
function setting --argument-names name default
    if set -q $name
        echo $$name
    else
        echo $default
    end
end

function fail
    echo "spike: $argv" >&2
    exit 1
end

# The registry is ClusterIP only, so a port-forward lives for the calls made through it. Sets
# $forward_pid; the caller stops it.
function open_registry
    if test -n "$(ss -H -ltn "sport = :$registry_port")"
        fail "local port $registry_port is in use; the calls would reach whatever holds it"
    end
    # The external program, not the kc function: fish does not return from a backgrounded function.
    kubectl --context k3d-hsl -n $namespace port-forward svc/schema-registry $registry_port:8081 >/dev/null 2>&1 &
    set -g forward_pid $last_pid
    for attempt in (seq 1 60)
        curl -fsS -m 5 -o /dev/null http://127.0.0.1:$registry_port/subjects 2>/dev/null; and return 0
        sleep 1
    end
    kill $forward_pid 2>/dev/null
    fail "the registry did not answer through the port-forward within 60 s"
end

function create_topic --argument-names topic
    set -l extra $argv[2..-1]
    kc exec hsl-dual-0 -c kafka -- bin/kafka-topics.sh --bootstrap-server localhost:9092 \
        --create --if-not-exists --topic $topic --partitions 1 --replication-factor 1 \
        --config retention.ms=3600000 --config retention.bytes=2000000000 \
        --config segment.bytes=268435456 --config message.timestamp.type=LogAppendTime $extra
    or fail "creating topic $topic failed"
end

function delete_topic --argument-names topic
    kc exec hsl-dual-0 -c kafka -- bin/kafka-topics.sh --bootstrap-server localhost:9092 \
        --delete --if-exists --topic $topic >/dev/null 2>&1
end

function register_subjects
    mkdir -p build; or fail "cannot create build/"
    # The output schema is the raw one with a record name of its own and a required rule_version.
    jq '.name = "CleanVehiclePosition" | .fields += [{"name": "rule_version", "type": "int", "doc": "The version of the cleaning rules that kept this report."}]' \
        schemas/VehiclePosition.avsc >$clean_schema_file
    or fail "writing $clean_schema_file failed"
    open_registry
    set -l url http://127.0.0.1:$registry_port
    uv run scripts/cluster/deploy/manage_schema_registry.py register --registry-url $url \
        --subject $input_topic-value --schema-file schemas/VehiclePosition.avsc --compatibility BACKWARD
    and uv run scripts/cluster/deploy/manage_schema_registry.py register --registry-url $url \
        --subject $output_topic-value --schema-file $clean_schema_file --compatibility BACKWARD
    set -l status_of_register $status
    kill $forward_pid 2>/dev/null
    test $status_of_register -eq 0; or fail "registering the subjects failed"
end

function delete_subjects
    open_registry
    for subject in $input_topic-value $output_topic-value
        curl -fsS -m 30 -X DELETE http://127.0.0.1:$registry_port/subjects/$subject >/dev/null 2>&1
        curl -fsS -m 30 -X DELETE "http://127.0.0.1:$registry_port/subjects/$subject?permanent=true" >/dev/null 2>&1
    end
    kill $forward_pid 2>/dev/null
end

function clean_up
    kc delete pod $job_pod $load_pod --ignore-not-found --wait >/dev/null
    kc delete configmap $job_configmap --ignore-not-found >/dev/null
    delete_topic $input_topic
    delete_topic $output_topic
    delete_subjects
    echo "spike: pod, configmap, topics and subjects removed"
end

function build_and_import
    fish scripts/cluster/deploy/build_images.fish refinement-processor; or fail "image build failed"
    k3d image import refinement-processor:dev -c hsl; or fail "image import failed"
end

# The job pod manifest with the SPIKE_* settings filled in.
function render_job_pod
    set -l submit "--driver-memory "(setting SPIKE_DRIVER_MEMORY 640m)
    set -l java_options (setting SPIKE_JAVA_OPTIONS "")
    test -n "$java_options"; and set submit "$submit --driver-java-options '$java_options'"
    set submit "$submit pyspark-shell"
    set -l arena_name SPIKE_UNUSED
    set -l arena (setting SPIKE_MALLOC_ARENA_MAX 0)
    test $arena -gt 0; and set arena_name MALLOC_ARENA_MAX
    string replace -a -- __SUBMIT_ARGS__ "$submit" <scripts/spikes/live-cleaning-spike.yaml \
        | string replace -a __MASTER__ (setting SPIKE_MASTER "local[2]") \
        | string replace -a __SHUFFLE_PARTITIONS__ (setting SPIKE_SHUFFLE_PARTITIONS 1) \
        | string replace -a __EXTRA_CONF__ (setting SPIKE_EXTRA_CONF "") \
        | string replace -a __ARENA_NAME__ $arena_name \
        | string replace -a __ARENA_VALUE__ $arena
end

function start_job
    kc create configmap $job_configmap --from-file=scripts/spikes/run_live_cleaning_job.py \
        --dry-run=client -o yaml | kc apply -f -
    or fail "creating the ConfigMap failed"
    render_job_pod | kc apply -f -; or fail "applying the pod failed"
    for attempt in (seq 1 90)
        set -l phase (kc get pod $job_pod -o jsonpath='{.status.phase}')
        if test "$phase" = Failed
            kc logs $job_pod --tail=60 >&2
            fail "the pod failed"
        end
        if kc logs $job_pod 2>/dev/null | string match -q '*"event": "started"*'
            return 0
        end
        sleep 5
    end
    kc logs $job_pod --tail=60 >&2
    fail "the job did not report started within 450 s"
end

function publish_one_report
    set -l script (cat scripts/spikes/replay_reports_to_topic.py | string collect)
    head -n 1 $recording | kc exec -i deploy/hfp-feed-ingest -- \
        env VEHICLE_POSITION_TOPIC=$input_topic python -c "$script" --rate 1 --count 1
    or fail "publishing the report failed"
end

function read_one_record
    # A second JVM inside the registry's 512 Mi container, so its heap is kept small.
    set -l record (kc exec deploy/schema-registry -c schema-registry -- \
        env KAFKA_HEAP_OPTS=-Xmx64m kafka-avro-console-consumer \
        --bootstrap-server hsl-kafka-bootstrap:9092 --topic $output_topic --from-beginning \
        --max-messages 1 --timeout-ms 120000 \
        --property schema.registry.url=http://localhost:8081)
    set -l consumer_status $status
    echo "record: $record"
    test $consumer_status -eq 0; or fail "the consumer failed (status $consumer_status)"
    string match -q '*"rule_version"*' -- $record; or fail "the record holds no rule_version"
end

function start_load_pod
    set -l config (kc get deploy hfp-feed-ingest \
        -o jsonpath='{.spec.template.spec.containers[0].envFrom[0].configMapRef.name}')
    test -n "$config"; or fail "the ingest's ConfigMap name could not be read"
    string replace -a __INGEST_CONFIG__ $config <scripts/spikes/live-cleaning-load.yaml \
        | kc apply -f -
    or fail "applying the load pod failed"
    kc wait --for=condition=Ready pod/$load_pod --timeout=180s; or fail "the load pod is not ready"
end

# One line per ingest and console-server pod: its name and restart count.
function restart_counts
    kc get pods -l 'app.kubernetes.io/name in (hfp-feed-ingest,console-server)' \
        -o jsonpath='{range .items[*]}{.metadata.name}={.status.containerStatuses[0].restartCount}{"\n"}{end}'
end

# Waits until the job has written no progress line for 15 s (the input is drained), at most 600 s.
function wait_for_drain
    for attempt in (seq 1 120)
        set -l newest (kc logs --timestamps --tail=300 $job_pod | string match -e '"event": "progress"' \
            | tail -n 1 | string split -m1 ' ')[1]
        if test -n "$newest"; and test (math (date +%s) - (date -d $newest +%s)) -ge 15
            return 0
        end
        sleep 5
    end
    fail "the job was still writing progress lines after 600 s"
end

# Reports sent but not yet consumed at the last batch that finished within $argv[1] seconds of the
# replay's start: the reports the replay has sent by that batch's end (rate x elapsed, capped at
# the total) minus the rows every batch up to it has read. $argv[2] is the start (epoch seconds),
# $argv[3] the progress file (end time of the batch, Spark's reading, rows, trigger ms), $argv[4]
# the send rate and $argv[5] the total. Spark's own maxOffsetsBehindLatest is not used: with no
# maxOffsetsPerTrigger a batch ends at the latest offset fetched when it is planned, so it reads
# 0 in run 1 whatever the backlog (249 of 249 batches).
function behind_at --argument-names mark started file rate total
    set -l value (awk -F'\t' -v s=$started -v m=$mark -v r=$rate -v c=$total '{ cum += $3; t = $1 - s; if (t >= 0 && t <= m) { sent = r * t; if (sent > c) sent = c; v = sent - cum; ok = 1 } } END { if (ok) print v }' $file)
    string match -qr '^-?[0-9.]+$' -- $value; or fail "no backlog reading at minute "(math $mark / 60)" (got '$value')"
    math -s0 "round($value)"
end

function load
    set -l available (free -m | awk '/^Mem:/ { print $7 }')
    test $available -ge 3000; or fail "$available MB are available and the run needs 3000"
    set -l rate (setting SPIKE_RATE 1200)
    set -l seconds (setting SPIKE_LOAD_SECONDS 600)
    set -l count (math "$rate * $seconds")
    set -l work (mktemp -d)
    echo "work directory: $work"
    echo "available memory before: $available MB"
    echo "settings: driver-memory="(setting SPIKE_DRIVER_MEMORY 640m)" master="(setting SPIKE_MASTER "local[2]")" shuffle-partitions="(setting SPIKE_SHUFFLE_PARTITIONS 1)" java-options="(setting SPIKE_JAVA_OPTIONS none)" malloc-arena-max="(setting SPIKE_MALLOC_ARENA_MAX unset)" extra-conf="(setting SPIKE_EXTRA_CONF none)
    echo "load: $rate reports/s for $seconds s ($count reports)"

    clean_up
    create_topic $input_topic
    create_topic $output_topic
    register_subjects
    set -q SPIKE_SKIP_BUILD; or build_and_import
    echo "image id: "(docker image inspect -f '{{.Id}}' refinement-processor:dev)
    set -l restarts_before (restart_counts)
    start_job
    start_load_pod

    head -n $count $recording | kc exec -i $load_pod -- sh -c 'cat > /data/load.jsonl'
    or fail "copying the recording to the load pod failed"
    kc exec -i $load_pod -- sh -c 'cat > /data/replay_reports_to_topic.py' \
        <scripts/spikes/replay_reports_to_topic.py
    or fail "copying the replay script failed"
    test (kc exec $load_pod -- sh -c 'wc -l < /data/load.jsonl') -eq $count
    or fail "the load pod holds another number of lines than $count"

    kc exec $load_pod -- sh -c "PYTHONPATH=/app python /data/replay_reports_to_topic.py --rate $rate --count $count < /data/load.jsonl" \
        >$work/replay.out
    or fail "the replay failed (see $work/replay.out)"
    cat $work/replay.out
    set -l started (string match -rg '^started_at (\S+)$' <$work/replay.out)
    set -l sent (string match -r 'sent (\d+) reports in ([\d.]+) s, ([\d.]+) reports/s' <$work/replay.out)
    test (count $sent) -eq 4; or fail "the replay printed no summary line"
    set -l achieved $sent[4]

    wait_for_drain
    kc logs --timestamps $job_pod >$work/job.log
    jq -R -r 'capture("^(?<t>[^ ]+) (?<j>[{].*)$") | (.t as $t | ($t | sub("[.][0-9]+Z$"; "Z") | fromdateiso8601) + (($t | capture("(?<f>[.][0-9]+)Z$").f | tonumber)? // 0)) as $e | (.j | try fromjson catch empty) | select(.event == "progress") | [$e, (.offsets_behind_latest | tostring), .input_rows, (.duration_ms.triggerExecution // 0)] | @tsv' \
        $work/job.log >$work/progress.tsv
    test -s $work/progress.tsv; or fail "the job log holds no progress line ($work/job.log)"
    set -l spark_behind_max (cut -f2 $work/progress.tsv | sort -n | tail -n 1)
    set -l backlog
    for minute in (seq 1 10)
        set -a backlog (behind_at (math "$minute * 60") $started $work/progress.tsv $rate $count)
    end
    set -l behind_1 $backlog[1]
    set -l behind_5 $backlog[5]
    set -l behind_10 $backlog[10]
    set -l median_trigger_ms (cut -f4 $work/progress.tsv | sort -n | awk '{ v[NR] = $1 } END { print v[int((NR + 1) / 2)] }')

    set -l peak (kc exec $job_pod -- cat /sys/fs/cgroup/memory.peak)
    string match -qr '^[0-9]+$' -- $peak; or fail "memory.peak read '$peak'"
    set -l query 'max(max_over_time(container_memory_working_set_bytes{namespace="hsl-platform",pod="live-cleaning-spike",container!=""}[20m]))'
    set -l working_set (kubectl --context k3d-hsl get --raw \
        "/api/v1/namespaces/hsl-platform/services/prometheus:http/proxy/api/v1/query?query="(jq -rn --arg q $query '$q | @uri') \
        | jq -r '.data.result[0].value[1] // empty')
    string match -qr '^[0-9.e+]+$' -- $working_set; or fail "Prometheus returned no working set for the job pod"
    set working_set (math -s0 "round($working_set)")

    kc exec -i $load_pod -- python - $output_topic <scripts/spikes/measure_output_latency.py >$work/latency.json
    or fail "reading the output topic failed"
    set -l p95_ms (jq -r .p95_ms $work/latency.json)
    set -l restarts_after (restart_counts)
    kc get pod $job_pod -o jsonpath='{.status.containerStatuses[0].restartCount} {.status.containerStatuses[0].lastState}{"\n"}' >$work/job-restarts.txt
    echo "available memory after: "(free -m | awk '/^Mem:/ { print $7 }')" MB"

    echo "replay start (epoch): $started"
    echo "achieved send rate (reports/s): $achieved"
    echo "backlog (reports sent, not yet consumed) per minute 1 to 10: $backlog"
    echo "offsets behind at minute 1: $behind_1"
    echo "offsets behind at minute 5: $behind_5"
    echo "offsets behind at minute 10: $behind_10"
    echo "Spark maxOffsetsBehindLatest, largest of all batches: $spark_behind_max"
    echo "median batch trigger execution (ms): $median_trigger_ms"
    echo "memory.peak (bytes): $peak"
    echo "max working set over the run (bytes): $working_set"
    echo "latency: "(cat $work/latency.json)
    echo "job pod: "(cat $work/job-restarts.txt)
    echo "restarts before: $restarts_before"
    echo "restarts after: $restarts_after"
    test "$restarts_before" = "$restarts_after"; or echo "WARNING: a restart count changed during the run"

    set -l biggest (math "max($peak, $working_set)")
    set -l growth (math "$behind_10 - $behind_1")
    set -l verdict STOP
    if test $biggest -le 1500000000; and test $growth -le 2400; and test (math -s0 "floor($achieved)") -ge 1140
        set verdict PASS
    else if test $biggest -le 2000000000; and test (math -s0 "ceil($p95_ms)") -le 10000
        set verdict FALLBACK
    end
    echo "lag growth minute 1 to 10: $growth"
    echo "verdict=$verdict"

    set -q SPIKE_KEEP; or clean_up
    test $verdict != STOP
end

switch "$argv"
    case load
        load
    case one
        clean_up
        create_topic $input_topic
        create_topic $output_topic
        register_subjects
        build_and_import
        start_job
        publish_one_report
        read_one_record
        echo spike-record-ok
    case clean
        clean_up
    case '*'
        echo "usage: live_cleaning_spike.fish one | load | clean" >&2
        exit 2
end
