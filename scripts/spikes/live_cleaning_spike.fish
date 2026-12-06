#!/usr/bin/env fish
# SPIKE-06 throwaway (phase 3): one report through PySpark in the cluster. Plan 02 deletes this
# directory.
#
#   fish scripts/cluster/cluster.fish run -- fish scripts/spikes/live_cleaning_spike.fish one
#   fish scripts/cluster/cluster.fish run -- fish scripts/spikes/live_cleaning_spike.fish clean
#
# `one` starts from nothing: it removes what an earlier run left, creates the two spike topics (1
# partition, retention 1 hour and 2 GB, the output one LogAppendTime) and registers their subjects,
# builds and imports refinement-processor:dev, applies the pod, publishes one report through the
# ingest's own code, reads one record from the output topic with kafka-avro-console-consumer and
# fails unless it holds rule_version. It prints `spike-record-ok` on success and leaves the pod,
# topics and subjects in place. `clean` removes them. Exit status 2 for bad usage, 1 on a failure.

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

function kc
    kubectl --context k3d-hsl -n $namespace $argv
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
    kc delete pod $job_pod --ignore-not-found --wait >/dev/null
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

function start_job
    kc create configmap $job_configmap --from-file=scripts/spikes/run_live_cleaning_job.py \
        --dry-run=client -o yaml | kc apply -f -
    or fail "creating the ConfigMap failed"
    kc apply -f scripts/spikes/live-cleaning-spike.yaml; or fail "applying the pod failed"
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

switch "$argv"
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
        echo "usage: live_cleaning_spike.fish one | clean" >&2
        exit 2
end
