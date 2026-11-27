#!/usr/bin/env fish
# The Phase 1 gate (Constitution Section 5): every repository check behind one command.
#
#   fish scripts/checks/gate.fish [--fast]   static checks; the pre-commit hook runs this
#   fish scripts/checks/gate.fish --full     --fast plus the test suites, the build and the regen check
#   fish scripts/checks/gate.fish --e2e      the Testcontainers end-to-end test (needs Docker)
#
# fish has no `set -e`, so a failing step does not stop the run: each step records its status, one
# PASS or FAIL line names it, and the exit status is 1 when any step failed, so one run reports
# every failure.

set -l root (git rev-parse --show-toplevel); or exit 1
cd $root; or exit 1

set -l mode fast
for argument in $argv
    switch $argument
        case --fast
            set mode fast
        case --full
            set mode full
        case --e2e
            set mode e2e
        case '*'
            echo "usage: gate.fish [--fast | --full | --e2e]" >&2
            exit 2
    end
end

set -g gate_failed

# step NAME COMMAND [ARG...]: run the command, print its result line, remember a failure.
function step --argument-names name
    $argv[2..-1]
    set -l code $status
    if test $code -eq 0
        echo "PASS $name"
    else
        echo "FAIL $name (exit $code)"
        set -ga gate_failed $name
    end
end

function dockerfiles
    git ls-files --cached --others --exclude-standard -- '*Dockerfile'
end

function lint_dockerfiles
    set -l files (dockerfiles)
    if test (count $files) -eq 0
        echo "lint_dockerfiles: no Dockerfile found, so nothing was checked" >&2
        return 1
    end
    hadolint $files
end

function workflow_files
    git ls-files --cached --others --exclude-standard -- '.github/workflows/*.yml'
end

function lint_workflows
    set -l files (workflow_files)
    if test (count $files) -eq 0
        echo "lint_workflows: no workflow file found, so nothing was checked" >&2
        return 1
    end
    actionlint $files
end

# Render one overlay and hand the same text to the workload-spec check and to kubeconform.
function check_overlay --argument-names overlay
    set -l rendered (kustomize build $overlay | string collect); or return 1
    if test -z "$rendered"
        echo "check_overlay: $overlay rendered nothing" >&2
        return 1
    end
    printf '%s\n' $rendered | uv run python scripts/checks/check_workload_spec.py
    set -l spec_status $pipestatus[-1]
    printf '%s\n' $rendered | kubeconform -ignore-missing-schemas
    set -l schema_status $pipestatus[-1]
    test $spec_status -eq 0 -a $schema_status -eq 0
end

# Exactly one thing is reachable from outside the cluster: the console-server Service (D-04,
# T-01-39). Both platform overlays are rendered and every Service of type NodePort or LoadBalancer,
# every Ingress, and every Kafka listener that is not internal (Strimzi creates the Services of
# those itself, so they are not in the render) is listed; the list must be exactly console-server.
function check_exposed_services
    set -l rendered
    for overlay in deploy/overlays/local deploy/overlays/local-services
        set -l one (kustomize build $overlay | string collect); or return 1
        if test -z "$one"
            echo "check_exposed_services: $overlay rendered nothing" >&2
            return 1
        end
        set -a rendered $one
    end
    set -l exposed (printf '%s\n---\n' $rendered | yq -N -r '
        select(.kind == "Service" and (.spec.type == "NodePort" or .spec.type == "LoadBalancer")) | .metadata.name,
        select(.kind == "Ingress") | "Ingress/" + .metadata.name,
        select(.kind == "Kafka") | .spec.kafka.listeners[] | select(.type != "internal") | "Kafka listener " + .name'
    )
    or return 1
    if test "$exposed" != console-server
        echo "check_exposed_services: exposed outside the cluster: '$exposed', expected exactly 'console-server'" >&2
        return 1
    end
end

# The topic manifests against the recorded partition count, retention and partitioner (EVT-03).
function check_event_log
    set -l rendered (kustomize build deploy/overlays/local | string collect); or return 1
    printf '%s\n' $rendered | uv run python scripts/checks/check_event_log_registry.py
end

# mypy reads its configuration from the working directory, so it runs inside the service.
function check_types
    uv --directory services/hfp-feed-ingest run mypy hfp_feed_ingest
end

function check_secrets
    gitleaks git . --no-banner --redact; or return 1
    gitleaks dir . --no-banner --redact
end

# The pin check must fail when the pin is wrong. The step passes only when the build fails with
# the pin's own message, so a gate that stopped checking, or a build that broke for another
# reason, is caught instead of passing vacuously.
function check_pin_gate_fails
    set -l output (./gradlew :console-server:verifyKafkaClients -PkafkaClientsVersion=4.4.0 2>&1)
    set -l code $status
    if test $code -eq 0
        echo "check_pin_gate_fails: verifyKafkaClients accepted kafka-clients 4.4.0" >&2
        return 1
    end
    if not string match -q '*kafka-clients resolves to*the broker pin is 4.3.2*' -- $output
        printf '%s\n' $output >&2
        echo "check_pin_gate_fails: the build failed, but not on the kafka-clients pin" >&2
        return 1
    end
end

function check_style
    ruff check .; or return 1
    ruff format --check .
end

function build_client
    pnpm --dir services/console-client run build
end

# Fast: the static checks, in the order the Constitution lists them. --e2e skips them: it runs in
# its own CI job beside the --full one.
if test $mode != e2e
    step ruff check_style
    step mypy check_types
    step gitleaks check_secrets
    step uv-lock-workspace uv lock --check
    step uv-lock-hfp-feed-ingest uv lock --check --project services/hfp-feed-ingest
    step python-pins uv run python scripts/checks/check_python_pins.py
    step image-digests uv run python scripts/checks/check_image_digests.py
    step test-map uv run python scripts/checks/check_test_map.py
    step workload-local-operators check_overlay deploy/overlays/local-operators
    step workload-local check_overlay deploy/overlays/local
    step workload-local-services check_overlay deploy/overlays/local-services
    step exposed-services check_exposed_services
    step event-log-registry check_event_log
    step hadolint lint_dockerfiles
    step actionlint lint_workflows
end

if test $mode = full
    step gradle-check ./gradlew :console-server:check
    step pin-gate-rejects-4.4.0 check_pin_gate_fails
    step pytest-hfp-feed-ingest uv --directory services/hfp-feed-ingest run pytest
    step pytest-checks uv run pytest scripts/checks/tests
    step pnpm-install pnpm --dir services/console-client install --frozen-lockfile
    step vitest pnpm --dir services/console-client run test
    step vite-build build_client
    step schema-regen fish scripts/checks/check_schema_regen.fish
end

if test $mode = e2e
    step build-images fish scripts/cluster/build_images.fish
    step e2e ./gradlew :tests:e2e:test
end

if test (count $gate_failed) -gt 0
    echo "gate: $mode failed: $gate_failed"
    exit 1
end
echo "gate: $mode passed"
