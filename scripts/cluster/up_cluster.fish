#!/usr/bin/env fish
# Bring the local platform up from nothing with no manual step (ADR 0012, ADR 0013):
# the k3d cluster hsl, the Strimzi 1.3.1 operator, one Kafka 4.3.2 node with its topic, and the
# Schema Registry with its subjects and their compatibility, all from the manifests under deploy/
# and contracts/event-log.json. Run it from the repository root; it takes no argument,
# reads no secret, and a second run on a running cluster changes nothing.
#
# Every kubectl call names --context k3d-hsl, so a developer's other kubeconfig contexts are never
# touched (T-01-16). The services of plan 01-16 join this command in a later stage.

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

set -l started (date +%s)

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

echo "[1/7] preflight"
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

echo "[2/7] cluster hsl"
if k3d cluster list hsl >/dev/null 2>&1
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

echo "[3/7] Strimzi operator"
kustomize build deploy/overlays/local-operators | kubectl --context k3d-hsl apply --server-side --force-conflicts -f -
set -l stage $pipestatus
if test "$stage" != "0 0"
    echo "operator stage failed (kustomize, kubectl exit codes: $stage)" >&2
    exit 1
end
for crd in kafkas kafkanodepools kafkatopics
    kubectl --context k3d-hsl wait --for=condition=Established crd/$crd.kafka.strimzi.io --timeout=120s; or exit 1
end
kubectl --context k3d-hsl -n $namespace rollout status deploy/strimzi-cluster-operator --timeout=300s; or exit 1

echo "[4/7] platform"
kustomize build deploy/overlays/local | kubectl --context k3d-hsl apply --server-side --force-conflicts -f -
set stage $pipestatus
if test "$stage" != "0 0"
    echo "platform stage failed (kustomize, kubectl exit codes: $stage)" >&2
    exit 1
end

echo "[5/7] waiting for Kafka and the Schema Registry"
kubectl --context k3d-hsl -n $namespace wait kafka/hsl --for=condition=Ready --timeout=900s; or exit 1
kubectl --context k3d-hsl -n $namespace wait kafkatopic/hfp.vehicle-position.v1 --for=condition=Ready --timeout=300s; or exit 1
kubectl --context k3d-hsl -n $namespace rollout status deploy/schema-registry --timeout=300s; or exit 1

# The registry is ClusterIP only, so the registration reaches it through a port-forward that lives
# for these two calls and is stopped whatever their result.
echo "[6/7] schema registry subjects"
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
    set registry_status 0
    uv run scripts/cluster/manage_schema_registry.py register-all --registry-url $registry_url; or set registry_status 1
    if test $registry_status -eq 0
        uv run scripts/cluster/manage_schema_registry.py check-compat --registry-url $registry_url; or set registry_status 1
    end
else
    echo "the registry did not answer GET /subjects through the port-forward within 60 s" >&2
end
kill $forward_pid 2>/dev/null
if test $registry_status -ne 0
    echo "schema registry stage failed" >&2
    exit 1
end

echo "[7/7] state"
kubectl --context k3d-hsl -n $namespace get pods; or exit 1
set -l elapsed (math (date +%s) - $started)
echo "up in $elapsed s"
echo "console-server will be at http://127.0.0.1:18473 (plan 01-16)"
