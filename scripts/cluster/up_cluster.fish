#!/usr/bin/env fish
# Bring the local platform up from nothing with no manual step (ADR 0012, ADR 0013):
# the k3d cluster hsl, the Strimzi 1.3.1 operator, one Kafka 4.3.2 node with its topic, the
# Schema Registry with its subjects and their compatibility, Prometheus and Fluent Bit on volumes of
# their own (the platform's readings and its container logs, outside Kafka, collected from the first
# start), then the four first-party images and
# the services that run them (hfp-feed-ingest, console-server and the console-client assets; the
# mosquitto image is only imported, deploy/overlays/test runs it), all
# from the manifests under deploy/ and contracts/event-log.json. Run it from the repository root;
# it takes no argument, reads no secret, and a second run on a running cluster changes nothing
# that did not change (the image builds come from Docker's layer cache).
#
# A paused cluster (see cluster_state.fish) is unpaused in stage 3 and this script never pauses it:
# deploy with `fish scripts/cluster/with_cluster.fish -- fish scripts/cluster/up_cluster.fish`, which
# closes it afterwards. with_cluster.fish refuses a cluster that is stopped, absent or unhealthy: then
# (also after a reboot or down_cluster.fish) run this script directly, and close_cluster.fish after it.
# The same recovery applies when a restart exceeds the wrapper's 300 s health limit (stage 6 took
# 412 s once). It holds the users lock, shared, for the whole run, so no one else pauses the
# cluster under it. Tested with pauses of minutes; not tested: pauses of hours, Windows sleep, a reboot.
#
# It holds the test-mode lock too and refuses, with status 1, while that is taken. It deletes the test
# broker before it applies the services, so a deploy always ends on the live feed. Both were tried:
# a deploy over test mode, and a deploy under a held lock.
#
# Every kubectl call names --context k3d-hsl, so a developer's other kubeconfig contexts are never
# touched (T-01-16). The services start last, because the producer does not register schemas and
# the consumer needs the topic.

set -l namespace hsl-platform
set -l min_memory_mb 3500

# k3d, kubectl and kustomize are pinned in mise.toml and are not on PATH outside `mise exec`.
if not command -q k3d; and command -q mise; and not set -q HSL_UP_UNDER_MISE
    set -lx HSL_UP_UNDER_MISE 1
    exec mise exec -- fish (status filename) $argv
end

if test (count $argv) -ne 0
    echo "usage: up_cluster.fish (no argument)" >&2
    exit 2
end

source (status dirname)/test_mode.fish; or exit 1

# fish cannot hold a lock itself, so the run restarts under flock. -o keeps the lock out of children,
# so a leftover port-forward cannot hold the cluster open.
if not set -q HSL_UP_HOLDS_USERS_LOCK
    set -lx HSL_UP_HOLDS_USERS_LOCK 1
    exec flock -s -o $cluster_users_lock fish (status filename)
end
if not set -q HSL_UP_HOLDS_TEST_MODE_LOCK
    set -lx HSL_UP_HOLDS_TEST_MODE_LOCK 1
    run_holding_test_mode_lock (status filename)
    exit $status
end

set -l started (date +%s)

# Stage banners, so a run read from a task pane says which stage it is in and which stage was slow:
# `stage <n> <name>` closes the previous stage with its duration and opens the next with the clock;
# `finish_stages` closes the last one and prints every duration. Globals, because the functions
# run in their own scope.
set -g stage_names
set -g stage_seconds
set -g stage_started (date +%s)
set -g stage_open 0
function stage
    set -l now (date +%s)
    if test $stage_open -eq 1
        set -a stage_seconds (math $now - $stage_started)
        echo "      done in $stage_seconds[-1] s"
    end
    set -g stage_open 1
    set -g stage_started $now
    set -a stage_names $argv[2]
    echo ""
    echo "[$argv[1]/10] $argv[2]  ("(date +%H:%M:%S)")"
end
function finish_stages
    set -l now (date +%s)
    set -a stage_seconds (math $now - $stage_started)
    set -g stage_open 0
    echo "      done in $stage_seconds[-1] s"
    echo ""
    echo "stage durations:"
    for position in (seq (count $stage_names))
        printf '  %3s s  %s\n' $stage_seconds[$position] $stage_names[$position]
    end
end

# The host port the cluster publishes (deploy/k3d/cluster.yaml). k3d rolls the whole cluster back
# when Docker cannot bind it, so say what holds it before trying.
function check_host_port_free
    set -l port (string match -rg '127\.0\.0\.1:([0-9]+):' <deploy/k3d/cluster.yaml)
    test -n "$port"; or begin
        echo "no 127.0.0.1:<port>:<nodeport> mapping found in deploy/k3d/cluster.yaml" >&2
        return 1
    end
    set -l holder (docker ps --filter publish=$port --format '{{.Names}}')
    set -l listening (ss -H -ltn "sport = :$port")
    if test -n "$holder"; or test -n "$listening"
        echo "host port $port is already in use (container: $holder); the cluster maps it to console-server" >&2
        echo "free the port, or change the port in deploy/k3d/cluster.yaml" >&2
        return 1
    end
end

# Run a kubectl wait; when it fails, print what a reader needs to see why (pods, warning events and
# the logs of every pod that is not ready) before exiting, so a timeout is a diagnosis, not just
# "timed out waiting". Usage: wait_or_dump <namespace> kubectl ... (the command, to run as given).
function wait_or_dump
    set -l ns $argv[1]
    set -l cmd $argv[2..-1]
    echo "      waiting: "(string replace -r '^kubectl --context k3d-hsl (-n \S+ )?' '' -- "$cmd")
    $cmd; and return 0
    echo "--- wait failed: $cmd" >&2
    kubectl --context k3d-hsl -n $ns get pods -o wide >&2
    kubectl --context k3d-hsl -n $ns get events --field-selector type=Warning --sort-by=.lastTimestamp >&2
    for pod in (kubectl --context k3d-hsl -n $ns get pods --no-headers | string match -rv '\s1/1\s+Running' | string replace -r '\s.*' '')
        echo "--- logs: $pod" >&2
        kubectl --context k3d-hsl -n $ns logs $pod --all-containers --tail=30 >&2
    end
    exit 1
end

stage 1 "preflight"
for tool in k3d kubectl kustomize docker curl uv
    if not command -q $tool
        echo "$tool is not on PATH (see mise.toml)" >&2
        exit 1
    end
end
docker info >/dev/null 2>&1; or begin
    echo "docker does not answer; start Docker first" >&2
    exit 1
end
test -f deploy/k3d/cluster.yaml; or begin
    echo "run this from the repository root: deploy/k3d/cluster.yaml not found" >&2
    exit 1
end
set -l available (free -m | awk '/^Mem:/ {print $7}')
echo "      available memory: $available MB"
if test -z "$available"
    echo "      WARNING: could not read the available memory" >&2
else if test $available -lt $min_memory_mb
    echo "      WARNING: under $min_memory_mb MB available; the stack needs about 3 GB, free memory first" >&2
end

# The images are built before the cluster exists: the npm and Gradle builds take the CPU and disk of
# the one node's host for minutes, and with Kafka starting beside them the probes of Kafka, the
# registry and the operator time out and the pods restart.
stage 2 "first-party images"
fish scripts/cluster/build_images.fish; or begin
    echo "image build failed" >&2
    exit 1
end

stage 3 "cluster hsl"
if k3d cluster list hsl >/dev/null 2>&1
    set -l state (cluster_state); or exit 1
    if contains -- $state paused mixed
        open_nodes; or exit 1
    end
    set -l running (docker inspect -f '{{.State.Status}}' k3d-hsl-serverlb 2>/dev/null)
    if test "$running" = running
        echo "      already running"
    else
        check_host_port_free; or exit 1
        k3d cluster start hsl; or exit 1
    end
else
    check_host_port_free; or exit 1
    k3d cluster create --config deploy/k3d/cluster.yaml; or exit 1
end

stage 4 "Strimzi operator"
kustomize build deploy/overlays/local-operators | kubectl --context k3d-hsl apply --server-side --force-conflicts -f -
set -l stage $pipestatus
if test "$stage" != "0 0"
    echo "operator stage failed (kustomize, kubectl exit codes: $stage)" >&2
    exit 1
end
for crd in kafkas kafkanodepools kafkatopics
    kubectl --context k3d-hsl wait --for=condition=Established crd/$crd.kafka.strimzi.io --timeout=120s; or exit 1
end
wait_or_dump $namespace kubectl --context k3d-hsl -n $namespace rollout status deploy/strimzi-cluster-operator --timeout=300s

stage 5 "platform"
kustomize build deploy/overlays/local | kubectl --context k3d-hsl apply --server-side --force-conflicts -f -
set stage $pipestatus
if test "$stage" != "0 0"
    echo "platform stage failed (kustomize, kubectl exit codes: $stage)" >&2
    exit 1
end

stage 6 "waiting for Kafka, the Schema Registry, Prometheus and Fluent Bit"
wait_or_dump $namespace kubectl --context k3d-hsl -n $namespace wait kafka/hsl --for=condition=Ready --timeout=900s
wait_or_dump $namespace kubectl --context k3d-hsl -n $namespace wait kafkatopic/hfp.vehicle-position.v1 --for=condition=Ready --timeout=300s
# After a stop and start the two waits above return at once on the Ready status Kafka had before the
# stop, so this rollout, whose init container waits for Kafka, has to cover the whole Kafka restart:
# it gets the same 900 s as the Kafka wait (a restart took over 5 minutes, which 300 s failed).
wait_or_dump $namespace kubectl --context k3d-hsl -n $namespace rollout status deploy/schema-registry --timeout=900s
wait_or_dump $namespace kubectl --context k3d-hsl -n $namespace rollout status statefulset/prometheus --timeout=300s
wait_or_dump $namespace kubectl --context k3d-hsl -n $namespace rollout status daemonset/fluent-bit --timeout=300s

# The registry is ClusterIP only, so the registration reaches it through a port-forward that lives
# for these two calls and is stopped whatever their result.
stage 7 "schema registry subjects"
set -l registry_port 18081
if test -n "$(ss -H -ltn "sport = :$registry_port")"
    echo "local port $registry_port is in use; the registration would talk to whatever holds it" >&2
    exit 1
end
kubectl --context k3d-hsl -n $namespace port-forward svc/schema-registry $registry_port:8081 >/dev/null 2>&1 &
set -l forward_pid $last_pid
set -l registry_url http://127.0.0.1:$registry_port
set -l registry_ready 0
for attempt in (seq 1 60)
    if curl -fsS -o /dev/null $registry_url/subjects 2>/dev/null
        set registry_ready 1
        break
    end
    sleep 1
end
set -l registry_status 1
if test $registry_ready -eq 1
    # GET /subjects answers before the registry has elected its leader, and a config update in that
    # window is answered 500 "leader is unknown" (50004). Both calls are idempotent, so the pair is
    # retried for up to a minute.
    for attempt in (seq 1 6)
        set registry_status 0
        uv run scripts/cluster/manage_schema_registry.py register-all --registry-url $registry_url; or set registry_status 1
        if test $registry_status -eq 0
            uv run scripts/cluster/manage_schema_registry.py check-compat --registry-url $registry_url; or set registry_status 1
        end
        test $registry_status -eq 0; and break
        echo "      registration attempt $attempt of 6 failed; retrying in 10 s" >&2
        sleep 10
    end
else
    echo "the registry did not answer GET /subjects through the port-forward within 60 s" >&2
end
kill $forward_pid 2>/dev/null
if test $registry_status -ne 0
    echo "schema registry stage failed" >&2
    exit 1
end

stage 8 "import the images into the cluster"
# Import only the images that changed since the last import: the import copies a tarball into the
# node (about 55 s for the three), and an unchanged image needs neither that nor a pod restart. A
# `:dev` tag is the same name for a rebuilt image, so applying the manifests alone does not move a
# running pod onto it; the deployments of the changed images are restarted in stage 9. The image id
# Docker reports (a manifest digest) is not the id the node reports (a config digest), so the id
# imported last is recorded in build/imported-image-ids, and an image counts as unchanged only when
# its id still equals the record and the node still holds it, which a recreated cluster does not.
set -l node k3d-hsl-server-0
set -l record build/imported-image-ids
set -l images hfp-feed-ingest:dev console-server:dev console-client:dev mosquitto:dev
set -l changed_images
set -l current_ids
for image in $images
    set -l local_id (docker image inspect $image --format '{{.Id}}')
    set -a current_ids "$image $local_id"
    set -l recorded_id
    test -f $record; and set recorded_id (awk -v image=$image '$1 == image {print $2}' $record)
    if test "$local_id" = "$recorded_id"; and docker exec $node crictl inspecti $image >/dev/null 2>&1
        echo "      $image: unchanged since the last import, not imported"
    else
        set -a changed_images $image
    end
end
if test (count $changed_images) -gt 0
    echo "      importing: $changed_images"
    k3d image import $changed_images -c hsl; or exit 1
end
mkdir -p build; and printf '%s\n' $current_ids >$record

stage 9 "services"
# A deployment that exists before the apply is running an older image if one of its images changed,
# so it is restarted after the apply; a first run has no deployment yet and starts on the new image.
set -l restart_deployments
for image in $changed_images
    switch $image
        case hfp-feed-ingest:dev
            set -a restart_deployments hfp-feed-ingest
        case console-server:dev console-client:dev
            # the console-client assets are copied in by an init container of the console-server pod
            contains console-server $restart_deployments; or set -a restart_deployments console-server
    end
end
set -l existing_deployments
for deployment in $restart_deployments
    kubectl --context k3d-hsl -n $namespace get deploy/$deployment >/dev/null 2>&1; and set -a existing_deployments $deployment
end
delete_test_broker; or exit 1
kustomize build deploy/overlays/local-services | kubectl --context k3d-hsl apply --server-side --force-conflicts -f -
set stage $pipestatus
if test "$stage" != "0 0"
    echo "services stage failed (kustomize, kubectl exit codes: $stage)" >&2
    exit 1
end
for deployment in $existing_deployments
    echo "      restarting $deployment onto the rebuilt image"
    kubectl --context k3d-hsl -n $namespace rollout restart deploy/$deployment; or exit 1
end
wait_or_dump $namespace kubectl --context k3d-hsl -n $namespace rollout status deploy/hfp-feed-ingest deploy/console-server --timeout=300s

stage 10 "state"
kubectl --context k3d-hsl -n $namespace get pods; or exit 1
finish_stages
set -l elapsed (math (date +%s) - $started)
echo "up in $elapsed s"
echo "console: http://127.0.0.1:18473"
