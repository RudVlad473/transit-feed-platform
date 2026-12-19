#!/usr/bin/env fish
# The Phase 1 gate (Constitution Section 5): every repository check behind one command.
#
#   fish scripts/checks/gate.fish [--fast]   static checks; the pre-commit hook runs this
#   fish scripts/checks/gate.fish --full     --fast plus the test suites, the build and the regen check
#   fish scripts/checks/gate.fish --full --part other|java|processor-integration [--shard K/N]
#                                            one part of --full, or one shard of the processor's integration suite
#   fish scripts/checks/gate.fish --images   build the images and scan them; the push workflow runs it as a job of its own
#   fish scripts/checks/gate.fish --scan    the supply-chain scans alone (lockfiles, tree, built images, remote images); the scheduled workflow
#   fish scripts/checks/gate.fish --remote-images   the third-party image scan alone; needs only kustomize, yq, trivy and network
#   fish scripts/checks/gate.fish --browser  deploy nonprod, run the named browser tests against it, and fail one that did not run
#
# fish has no `set -e`, so a failing step does not stop the run: each step records its status, one
# PASS or FAIL line names it, and the exit status is 1 when any step failed, so one run reports
# every failure.

set -l root (git rev-parse --show-toplevel); or exit 1
cd $root; or exit 1

set -l usage "usage: gate.fish [--fast | --full [--part other|java|processor-integration [--shard K/N]] | --images | --scan | --remote-images | --browser]"
set -l modes fast full images scan remote-images browser
argparse -n gate.fish -x (string join , -- $modes) $modes part= shard= -- $argv
or begin
    echo $usage >&2
    exit 2
end

set -l mode fast
for name in $modes
    set -q _flag_(string replace -a -- - _ $name); and set mode $name
end

# The shard of the processor's integration suite to run, as its number and the number of shards.
set -l shard 1 1
set -l invalid (count $argv)
if set -q _flag_part
    test $mode = full; and contains -- "$_flag_part" other java processor-integration
    or set invalid 1
end
if set -q _flag_shard
    set shard (string split / -- $_flag_shard)
    test "$_flag_part" = processor-integration
    and string match -qr '^[1-9][0-9]*/[1-9][0-9]*$' -- $_flag_shard
    and test $shard[1] -le $shard[2]
    or set invalid 1
end
if test $invalid -ne 0
    echo $usage >&2
    exit 2
end

# The parts of --full this run takes; no other mode has any.
set -l parts
if test $mode = full
    set parts other java processor-integration
    set -q _flag_part; and set parts $_flag_part
end

set -g gate_failed

# Trivy's policy, passed to every trivy command by --config: without it a command runs Trivy's
# defaults, whose exit code is 0, so a finding would pass.
set -g trivy_policy shared/configs/supply-chain/trivy.yaml

# The real overlays, nonprod's and prod's, which must never carry test mode, and with them nonprod's
# services stage, which carries it on purpose and so is a test overlay.
# `trivy config` and the remote image scan both read their render (build/scan/), so this is the one
# place the lists are written.
set -g real_overlays deploy/overlays/nonprod/1-operators deploy/overlays/nonprod/2-platform deploy/overlays/services deploy/overlays/nonprod/4-front deploy/overlays/prod/0-flux deploy/overlays/prod/1-operators deploy/overlays/prod/2-platform deploy/overlays/prod/3-jobs deploy/overlays/prod/4-services deploy/overlays/prod/5-front
set -g scan_overlays $real_overlays deploy/overlays/nonprod/3-services
# The prod stages, every folder under deploy/overlays/prod/, so that the checks of what prod may run
# cover a stage added later without an edit here.
set -g prod_overlays deploy/overlays/prod/*

# The spec files --browser runs, and the tests in them that must run and pass (VER-09, VER-10), each title
# copied character for character from its spec: the one boundary test, the four accessibility tests and
# the attribution test. Playwright runs only these (--grep over the titles), not the other smoke tests, and
# check_browser_report.fish then fails the run when any one of them is absent, skipped or failed.
set -g browser_spec_files \
    specs/scenario-map/boundary-frames.spec.ts \
    specs/page-load/accessibility.spec.ts specs/scenario-map/accessibility-banner-down.spec.ts \
    specs/page-load/cluster-smoke.spec.ts
set -g browser_required_titles \
    "boundary: browser and console-server — every frame the page receives matches its contract" \
    "every tab stop shows a visible focus outline" \
    "without WebGL 2 the page says the map is unavailable" \
    "axe finds no violation with the Staleness banner up" \
    "axe finds no violation with the Staleness banner down" \
    "attribution is visible in full"
set -g browser_report $root/build/browser/report.json

# Seconds each file of the processor's integration suite took, which balance the shards of --shard.
# Measured in CI run 50500779998 (d3afe79, 2026-12-19) between the timestamps of pytest's per-file
# lines; upkeep ran first there, so its value also holds that run's first image pulls.
set -g processor_integration_seconds \
    src/refinement_processor/tests/integration/test_history_upkeep_integration.py=351 \
    src/refinement_processor/tests/integration/test_history_coupling_integration.py=191 \
    src/refinement_processor/tests/integration/test_history_wipe_integration.py=142 \
    src/refinement_processor/tests/integration/test_history_integration.py=126 \
    src/refinement_processor/tests/integration/test_history_restart_integration.py=105 \
    src/refinement_processor/tests/integration/test_cleaning_integration.py=55 \
    src/refinement_processor/tests/integration/test_drop_metrics_integration.py=32 \
    src/refinement_processor/tests/integration/test_newer_schema_integration.py=30 \
    src/refinement_processor/tests/integration/test_session_heap_integration.py=8 \
    src/refinement_processor/tests/integration/test_session_secrets_integration.py=6
# What a file the list lacks counts as: about the mean of that run, 1046 s over 10 files, rounded up.
set -g processor_integration_unlisted_seconds 120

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

# The files the repository check scripts read as arguments: tracked and not-yet-added files, no ignored
# file, and none under a planning, documentation, dependency or build directory (the planning notes and
# the documentation quote violating examples on purpose; the rest is tool output). A tracked file
# deleted from the working tree is dropped, since a reader would fail on it.
function repo_files
    for file in (git ls-files --cached --others --exclude-standard -- . ':(exclude,glob)**/.planning/**' ':(exclude,glob)**/docs/**' ':(exclude,glob)**/node_modules/**' ':(exclude,glob)**/.git/**' ':(exclude,glob)**/build/**' ':(exclude,glob)**/.venv/**')
        test -f $file; and echo $file
    end
end

# A source file an ignore rule hides is never committed, and the build passes here while a clone
# cannot compile (2026-12-06: the build-output rule `out/` hid the hexagonal package then named
# `port/out`, now `port/outbound`). The build logic's sources sit under shared/, so the shared
# pathspec covers them: a package segment named `build` would hide them the same way.
function check_no_ignored_source
    set -l hidden (git ls-files --others --ignored --exclude-standard -- ':(glob)services/*/src/**' ':(glob)shared/**/src/**' ':(exclude,glob)**/__pycache__/**')
    if test (count $hidden) -gt 0
        printf 'ignored source file, never committed: %s\n' $hidden >&2
        return 1
    end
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

# A render is held as a list of lines, never through `string collect` or `string split0`: on fish
# 4.2.1 either one took over 70 s of CPU to capture a 900 KB render that line splitting takes in 50 ms.

# Render one overlay and hand the same text to the workload-spec check and to kubeconform.
function check_overlay --argument-names overlay
    set -l rendered (kustomize build $overlay); or return 1
    if test (count $rendered) -eq 0
        echo "check_overlay: $overlay rendered nothing" >&2
        return 1
    end
    printf '%s\n' $rendered | uv run python scripts/checks/check_workload_spec.py
    set -l spec_status $pipestatus[-1]
    printf '%s\n' $rendered | kubeconform -ignore-missing-schemas -summary
    set -l schema_status $pipestatus[-1]
    test $spec_status -eq 0 -a $schema_status -eq 0
end

# A package both TypeScript packages name takes its version from the catalog of pnpm-workspace.yaml in
# both, so the version is written once. A workspace package is named as workspace:* instead.
function check_typescript_pins
    # One "name: value" line per package both manifests name, with both values when they differ.
    set -l shared (yq ea -p json -oy -r '
        [(.dependencies, .devDependencies) | to_entries | .[]]
        | group_by(.key) | .[] | select(length > 1)
        | .[0].key + ": " + ([.[].value] | unique | join(", "))
    ' services/console-client/package.json tests/browser/package.json); or return 1
    if test (count $shared) -eq 0
        echo "check_typescript_pins: the two package.json files name no package in common, so nothing was compared" >&2
        return 1
    end
    set -l from_catalog (yq -r '.catalog | keys | .[] | . + ": catalog:"' pnpm-workspace.yaml); or return 1
    set -l stray
    for line in $shared
        if not contains -- $line $from_catalog; and not string match -qr ': workspace:\*$' -- $line
            set -a stray $line
        end
    end
    if test (count $stray) -gt 0
        printf 'check_typescript_pins: not taken from the catalog in both: %s\n' $stray >&2
        return 1
    end
end

# Every requires-python, of a pyproject.toml and of a PEP 723 block, mirrors target-version of
# shared/configs/python/ruff.toml. Not checked: a dependency's specifier form, or that a
# pyproject.toml with dependencies has a lock.
function check_python_floor
    set -l target (yq -p toml -oy -r '."target-version"' shared/configs/python/ruff.toml); or return 1
    if not string match -qr '^py3[0-9]+$' -- "$target"
        echo "check_python_floor: shared/configs/python/ruff.toml target-version $target is not of the form py3NN" >&2
        return 1
    end
    set -l floor ">=3."(string replace py3 '' -- $target)
    set -l checked
    set -l wrong
    for file in (repo_files)
        set -l value
        if test (path basename $file) = pyproject.toml
            set value (yq -p toml -oy -r '.project."requires-python"' $file); or return 1
        else if string match -q '*.py' -- $file; and grep -qx '# /// script' $file
            set value (sed -n '/^# \/\/\/ script$/,/^# \/\/\/$/{//!s/^# \?//p}' $file | yq -p toml -oy -r '."requires-python"'); or return 1
        else
            continue
        end
        set -a checked $file
        if test "$value" != "$floor"
            echo "check_python_floor: $file: requires-python $value, expected $floor" >&2
            set -a wrong $file
        end
    end
    if test (count $checked) -eq 0
        echo "check_python_floor: no pyproject.toml and no PEP 723 block found, so nothing was checked" >&2
        return 2
    end
    test (count $wrong) -eq 0
end

# What the outside reaches in one environment: the console-server Service (a node port on the server's
# loopback, for nonprod's tunnel) and Traefik (the public one), whose routes lead to console-server
# alone. The platform and front overlays are rendered with each services overlay on its own, never all
# of them (console-server would be listed twice). Strimzi creates the Services of an external Kafka
# listener itself, so they are not in the render and the listener is looked at instead.
# Not checked: a middleware that calls a backend of its own (errors, forwardAuth).
# Usage: check_environment_exposure <platform-overlay> <front-overlay> <services-overlay>...
function check_environment_exposure --argument-names platform front
    for services in $argv[3..-1]
        set -l rendered
        for overlay in $platform $services $front
            set -l one (kustomize build $overlay); or return 1
            if test (count $one) -eq 0
                echo "check_exposed_services: $overlay rendered nothing" >&2
                return 1
            end
            set -a rendered $one ---
        end
        set -l exposed (printf '%s\n' $rendered | yq -N -r '
            select(.kind == "Service" and (.spec.type == "NodePort" or .spec.type == "LoadBalancer")) | .metadata.name,
            select(.kind == "Ingress") | "Ingress/" + .metadata.name,
            select(.kind == "IngressRouteTCP" or .kind == "IngressRouteUDP" or .kind == "TraefikService") | .kind + "/" + .metadata.name,
            select(.kind == "Kafka") | .spec.kafka.listeners[] | select(.type != "internal") | "Kafka listener " + .name'
        )
        or return 1
        set exposed (printf '%s\n' $exposed | sort)
        if test "$exposed" != "console-server traefik"
            echo "check_exposed_services: with $services, exposed outside the cluster: '$exposed', expected exactly 'console-server traefik'" >&2
            return 1
        end
    end

    set -l rendered (kustomize build $front); or return 1
    # One line per backend of a rule; a rule that names none prints "no backend".
    set -l backends (printf '%s\n' $rendered | yq -N -r 'select(.kind == "IngressRoute") | .spec.routes[] | (.services // [{"name": "no backend"}]) | .[].name'); or return 1
    if test (count $backends) -eq 0
        echo "check_exposed_services: $front renders no IngressRoute rule, so no route was checked" >&2
        return 1
    end
    for backend in $backends
        if test "$backend" != console-server
            echo "check_exposed_services: an IngressRoute rule of $front leads to '$backend', expected console-server" >&2
            return 1
        end
    end
    set -l target (printf '%s\n' $rendered | yq -N -r 'select(.kind == "Service" and .metadata.name == "console-server") | (.spec.type, .spec.externalName, .spec.ports[].port)'); or return 1
    if test "$target" != "ExternalName console-server.hsl-platform.svc.cluster.local 8080"
        echo "check_exposed_services: the console-server of $front is '$target', not the ExternalName of console-server.hsl-platform port 8080" >&2
        return 1
    end
    # console-server ignores `;...` in a path, so a rule that is not one exact Path has to refuse it,
    # or a request slips past the limits of the exact-path rule.
    set -l open (printf '%s\n' $rendered | yq -N -r 'select(.kind == "IngressRoute") | .spec.routes[].match | select((contains("&& Path(") or contains("&& !PathRegexp(`;`)")) | not)'); or return 1
    if test (count $open) -gt 0
        printf "check_exposed_services: a rule of $front names no exact Path and lets a ; through: %s\n" $open >&2
        return 1
    end
end

# Each environment on its own, so that one cannot stand in for the other.
function check_exposed_services
    check_environment_exposure deploy/overlays/nonprod/2-platform deploy/overlays/nonprod/4-front deploy/overlays/services deploy/overlays/nonprod/3-services; or return 1
    check_environment_exposure deploy/overlays/prod/2-platform deploy/overlays/prod/5-front deploy/overlays/prod/4-services
end

# A pod naming a ServiceAccount that no manifest creates is never admitted (the ReplicaSet reports
# `serviceaccount not found` and the rollout waits for nothing), and neither kubeconform nor Trivy
# looks across documents. Every serviceAccountName of a Deployment, a Job or a CronJob's job must be a
# ServiceAccount of the same render.
function check_service_accounts
    for overlay in $scan_overlays
        set -l rendered (kustomize build $overlay); or return 1
        if test (count $rendered) -eq 0
            echo "check_service_accounts: $overlay rendered nothing" >&2
            return 1
        end
        set -l missing (printf '%s\n' $rendered | yq ea -r '
            [
                (select(.kind == "Deployment" or .kind == "Job") | .spec.template.spec.serviceAccountName),
                (select(.kind == "CronJob") | .spec.jobTemplate.spec.template.spec.serviceAccountName)
            ] as $used
            | [select(.kind == "ServiceAccount") | .metadata.name] as $made
            | ($used - $made)[]'
        )
        or return 1
        if test -n "$missing"
            echo "check_service_accounts: $overlay renders no ServiceAccount named: $missing" >&2
            return 1
        end
    end
end

# No real overlay may carry the ingest's test mode or the test broker. Test mode is the
# ingest's TEST_ENVIRONMENT setting, as a ConfigMap key or an env entry (compared whatever its case,
# because the ingest reads it that way), and the broker it then connects to: an object named or
# labelled mosquitto, or a mosquitto image. yq exits 0 on a finding, so the step fails on any output,
# and on a render that holds no Kubernetes object, because a scan that found nothing proves nothing.
# The image name is compared with test("^(a|b)$"): in yq 4.54.1 a pipe binds before `or`, so
# `x | . == "a" or . == "b"` never compares x with "b". A branch is proven only by a violating input.
function check_test_mode
    set -l rendered
    for overlay in $real_overlays
        set -l one (kustomize build $overlay); or return 1
        if test (count $one) -eq 0
            echo "check_test_mode: $overlay rendered nothing" >&2
            return 1
        end
        set -a rendered $one ---
    end
    set -l objects (printf '%s\n' $rendered | yq -N -r 'select(.kind != null) | .kind'); or return 1
    if test (count $objects) -eq 0
        echo "check_test_mode: the render holds no Kubernetes object, so nothing was checked" >&2
        return 1
    end
    set -l found (printf '%s\n' $rendered | yq -N -r '
        select(.kind != null) | (
            (select(((.metadata.name // "") | test("mosquitto")) or ((.metadata.labels // {}) | to_entries | map(select(.value == "mosquitto")) | length > 0))
                | .kind + "/" + (.metadata.name // "<unnamed>") + ": is named or labelled as the test broker"),
            (select(.kind == "ConfigMap" and ((.data // {}) | keys | map(select(upcase == "TEST_ENVIRONMENT")) | length > 0))
                | .kind + "/" + (.metadata.name // "<unnamed>") + ": data sets TEST_ENVIRONMENT"),
            (select([.. | select(tag == "!!map" and has("env")) | .env | select(tag == "!!seq") | .[] | select((.name // "") | upcase == "TEST_ENVIRONMENT")] | length > 0)
                | .kind + "/" + (.metadata.name // "<unnamed>") + ": env sets TEST_ENVIRONMENT"),
            (select([.. | select(tag == "!!map" and has("image")) | .image | select(tag == "!!str") | select(sub("@.*"; "") | sub(".*/"; "") | sub(":.*"; "") | test("^(eclipse-)?mosquitto$"))] | length > 0)
                | .kind + "/" + (.metadata.name // "<unnamed>") + ": runs the test broker\'s image")
        )'); or return 1
    if test (count $found) -gt 0
        printf '%s\n' $found
        return 1
    end
end

# Render one prod stage for a check of what prod may run. A render with no Kubernetes object is a
# failure, because a check that read nothing proves nothing.
# Usage: set -l rendered (render_prod_stage <overlay>); or return 1
function render_prod_stage --argument-names overlay
    set -l rendered (kustomize build $overlay); or return 1
    set -l objects (printf '%s\n' $rendered | yq -N -r 'select(.kind != null) | .kind'); or return 1
    if test (count $objects) -eq 0
        echo "render_prod_stage: $overlay renders no Kubernetes object, so nothing was checked" >&2
        return 1
    end
    printf '%s\n' $rendered
end

# Prod's Kafka keeps its data on a claim. nonprod's platform stage replaces the storage with
# `ephemeral`, which loses every message at a pod restart.
function check_no_ephemeral_kafka_in_prod
    set -l pools
    set -l found
    for overlay in $prod_overlays
        set -l rendered (render_prod_stage $overlay); or return 1
        set -a pools (printf '%s\n' $rendered | yq -N -r 'select(.kind == "KafkaNodePool") | .metadata.name'); or return 1
        # The storage itself and, for jbod, each of its volumes.
        set -a found (printf '%s\n' $rendered | env STAGE=$overlay yq -N -r '
            select(.kind == "KafkaNodePool" and ([.spec.storage | (., .volumes[]) | select(.type == "ephemeral")] | length > 0))
            | strenv(STAGE) + " KafkaNodePool/" + .metadata.name + ": storage is ephemeral"'); or return 1
    end
    if test (count $pools) -eq 0
        echo "check_no_ephemeral_kafka_in_prod: the prod stages render no KafkaNodePool, so nothing was checked" >&2
        return 1
    end
    if test (count $found) -gt 0
        printf '%s\n' $found
        return 1
    end
end

# Prod has no flag service: no object named or labelled flipt, no flipt image whatever its registry
# and tag, and no FLAG_SERVICE_URL, in any letter case, in a ConfigMap or an env entry.
function check_no_flag_service_in_prod
    set -l found
    for overlay in $prod_overlays
        set -l rendered (render_prod_stage $overlay); or return 1
        set -a found (printf '%s\n' $rendered | env STAGE=$overlay yq -N -r '
            select(.kind != null) | (
                (select(((.metadata.name // "") | test("flipt")) or ((.metadata.labels // {}) | to_entries | map(select(.value == "flipt")) | length > 0))
                    | strenv(STAGE) + " " + .kind + "/" + (.metadata.name // "<unnamed>") + ": is named or labelled as the flag service"),
                (select(.kind == "ConfigMap" and ((.data // {}) | keys | map(select(upcase == "FLAG_SERVICE_URL")) | length > 0))
                    | strenv(STAGE) + " " + .kind + "/" + (.metadata.name // "<unnamed>") + ": data sets FLAG_SERVICE_URL"),
                (select([.. | select(tag == "!!map" and has("env")) | .env | select(tag == "!!seq") | .[] | select((.name // "") | upcase == "FLAG_SERVICE_URL")] | length > 0)
                    | strenv(STAGE) + " " + .kind + "/" + (.metadata.name // "<unnamed>") + ": env sets FLAG_SERVICE_URL"),
                (select([.. | select(tag == "!!map" and has("image")) | .image | select(tag == "!!str") | select(sub("@.*"; "") | sub(".*/"; "") | sub(":.*"; "") | test("^flipt$"))] | length > 0)
                    | strenv(STAGE) + " " + .kind + "/" + (.metadata.name // "<unnamed>") + ": runs the flag service\'s image")
            )'); or return 1
    end
    if test (count $found) -gt 0
        printf '%s\n' $found
        return 1
    end
end

# A release deletes what it no longer names, so everything in prod that holds data, or whose deletion
# takes data with it, is marked prune: disabled: local-path deletes a volume with its claim, and a
# pruned Namespace everything in it, the claims Strimzi makes included.
function check_no_prunable_data_in_prod
    set -l kinds
    set -l found
    for overlay in $prod_overlays
        set -l rendered (render_prod_stage $overlay); or return 1
        set -a kinds (printf '%s\n' $rendered | yq -N -r 'select(.kind != null) | .kind'); or return 1
        set -a found (printf '%s\n' $rendered | env STAGE=$overlay yq -N -r '
            select((.kind // "") | test("^(PersistentVolumeClaim|Namespace|CustomResourceDefinition|Kafka|KafkaNodePool|KafkaTopic)$"))
            | select((.metadata.annotations."kustomize.toolkit.fluxcd.io/prune" // "") != "disabled")
            | strenv(STAGE) + " " + .kind + " " + .metadata.name'); or return 1
    end
    if test (count $found) -gt 0
        printf '%s: not marked prune: disabled\n' $found
        return 1
    end
    for kind in PersistentVolumeClaim Namespace
        if not contains -- $kind $kinds
            echo "check_no_prunable_data_in_prod: the prod stages render no $kind, so nothing was checked" >&2
            return 1
        end
    end
end

# Each environment's Traefik believes a PROXY header from the front proxy's addresses only: its render
# sets exactly the two trustedips flags, each the proxyAddress values of networks.yaml. Every
# proxyprotocol flag is read, so that `insecure`, which believes any sender, fails too.
function check_front_proxy_trust
    set -l addresses (yq -e -r '.networks[] | select(has("proxyAddress")) | .proxyAddress + "/32"' deploy/front-proxy/networks.yaml)
    or return 1
    set -l trusted (string join , $addresses)
    set -l wanted --entrypoints.web.proxyprotocol.trustedips=$trusted --entrypoints.websecure.proxyprotocol.trustedips=$trusted
    set -l differs 0
    for overlay in deploy/overlays/nonprod/4-front deploy/overlays/prod/5-front
        set -l rendered (render_prod_stage $overlay); or return 1
        set -l traefik (printf '%s\n' $rendered | yq -N -r 'select(.kind == "Deployment" and .metadata.name == "traefik") | .metadata.name')
        or return 1
        if test (count $traefik) -eq 0
            echo "check_front_proxy_trust: $overlay renders no Deployment traefik, so nothing was checked" >&2
            return 1
        end
        set -l flags (printf '%s\n' $rendered | yq -N -r 'select(.kind == "Deployment" and .metadata.name == "traefik")
            | .spec.template.spec.containers[].args[] | select(downcase | contains("proxyprotocol"))')
        or return 1
        if test (count $flags) -ne 2; or not contains -- $wanted[1] $flags; or not contains -- $wanted[2] $flags
            echo "$overlay: Traefik's proxyprotocol flags are [$flags], and deploy/front-proxy/networks.yaml wants [$wanted]"
            set differs 1
        end
    end
    test $differs = 0
end

# The topic manifests against the recorded partition count, retention and partitioner (EVT-03).
function check_event_log
    set -l rendered (kustomize build deploy/overlays/nonprod/2-platform); or return 1
    printf '%s\n' $rendered | uv run python scripts/checks/check_event_log_registry.py
end

# Prometheus's own parser over its configuration and rule file. The config is checked for syntax
# only, because later scrape jobs name credentials_file and ca_file paths that exist only in the pod.
function check_prometheus
    promtool check config --syntax-only deploy/base/prometheus/prometheus.yml; or return 1
    promtool check rules deploy/base/prometheus/rules.yml; or return 1
    promtool test rules deploy/base/prometheus/rules_test.yml
end

# mypy reads its configuration from the working directory, so it runs inside the service.
function check_types
    uv --directory services/hfp-feed-ingest run mypy src/hfp_feed_ingest
end

function check_processor_types
    uv --directory services/refinement-processor run mypy src/refinement_processor
end

# The service is not installed, so src/ goes on the import path. The contracts are in its
# pyproject.toml.
function check_imports
    set -l paths src ../../shared/libs/event-log/python/src ../../shared/libs/observability/python/src \
        ../../shared/libs/container-fixtures/python/src
    uv --directory services/hfp-feed-ingest run env PYTHONPATH=(string join : $paths) lint-imports --no-cache
end

function check_processor_imports
    set -l paths src ../../shared/libs/event-log/python/src ../../shared/libs/observability/python/src \
        ../../shared/libs/container-fixtures/python/src
    uv --directory services/refinement-processor run env PYTHONPATH=(string join : $paths) lint-imports --no-cache
end

function check_secrets
    gitleaks git . --no-banner --redact --config shared/configs/supply-chain/.gitleaks.toml; or return 1
    gitleaks dir . --no-banner --redact --config shared/configs/supply-chain/.gitleaks.toml
end

# The file an overlay is rendered to, the path that shared/configs/supply-chain/.trivyignore.yaml
# names. It is spelled from the whole path below deploy/overlays/, because a prod and a nonprod stage
# share a directory name.
function build_render_path --argument-names overlay
    set -l below (string replace -r '^deploy/overlays/' '' -- $overlay)
    echo build/scan/(string replace -a / - -- $below).yaml
end

# Render every overlay of scan_overlays into build/scan/ (ignored by git). Any other file there is
# removed first: `trivy config` reads the whole directory, so a leftover would be scanned as current.
function render_scan_overlays
    mkdir -p build/scan; or return 1
    set -l renders
    for overlay in $scan_overlays
        set -a renders (build_render_path $overlay)
    end
    for file in build/scan/*
        contains -- $file $renders; and continue
        if command -q trash-put
            trash-put $file; or return 1
        else
            # A CI runner has no trash-put; an emptied file holds nothing to scan.
            echo -n >$file; or return 1
        end
    end
    for overlay in $scan_overlays
        kustomize build $overlay >(build_render_path $overlay); or return 1
    end
end

# Every image the rendered overlays run that this repository does not build, one reference per line
# as the manifest writes it (tag and sha256 digest), sorted and without duplicates. Two sources:
#  A. every string-valued `image` key of the render, whatever the kind: containers, init containers
#     and the Kafka resource's spec.kafka.image. A CRD schema also has `image` keys, with a map as
#     value, so only a string is a reference.
#  B. the env var STRIMZI_DEFAULT_TOPIC_OPERATOR_IMAGE of the operator Deployment: Strimzi starts the
#     entity operator's topic operator from it, and no manifest has an image line for it.
# First-party images (tag dev, no digest: scripts/cluster/deploy/build_images.fish) are dropped, the
# third-party ones never by name. An empty list or a missing variable is a failure, never a pass.
function remote_images
    render_scan_overlays; or return 1
    set -l files
    for overlay in $scan_overlays
        set -l file (build_render_path $overlay)
        if not test -s $file
            echo "remote_images: $file is missing or empty, so the list could not be read" >&2
            return 1
        end
        set -a files $file
    end
    set -l named (yq -N -r '.. | select(tag == "!!map" and has("image")) | .image | select(tag == "!!str")' $files); or return 1
    set -l remote (printf '%s\n' $named | string match -v -r '^$|^[^@]*:dev$')
    if test (count $remote) -eq 0
        echo "remote_images: the rendered overlays name no remote image, so nothing was scanned" >&2
        return 1
    end
    set -l topic (yq -N -r 'select(.kind == "Deployment") | .spec.template.spec.containers[].env[] | select(.name == "STRIMZI_DEFAULT_TOPIC_OPERATOR_IMAGE") | .value' $files); or return 1
    if test (count $topic) -eq 0
        echo "remote_images: the operator Deployment no longer sets STRIMZI_DEFAULT_TOPIC_OPERATOR_IMAGE, so the list could shrink unseen" >&2
        return 1
    end
    printf '%s\n' $remote $topic | sort -u
end

# `trivy image` over every remote image, by the reference the manifest writes, so the bytes scanned are
# the bytes pinned. Policy is shared/configs/supply-chain/trivy.yaml and
# shared/configs/supply-chain/.trivyignore.yaml; no policy flag here beyond --config. Not in
# --images, which the push workflow runs: an advisory appears against an image nobody touched, and a
# push must not fail on one.
function check_trivy_remote_images
    set -l images (remote_images); or return 1
    set -l failed 0
    for image in $images
        echo "trivy-remote-images: remote image $image" >&2
        trivy image --config $trivy_policy --quiet --scanners vuln,secret $image; or set failed 1
    end
    echo "trivy-remote-images:scanned "(count $images)" remote images" >&2
    test $failed -eq 0
end

# Trivy's misconfiguration checks (least privilege among them) over what the cluster would run: the
# rendered overlays, written to build/scan/, and over the Dockerfiles. Every severity fails here, because the
# LOW checks (a user id at or below 10000) are the ones that decide least privilege. The Kafka custom
# resource is not covered by Trivy's Kubernetes checks: its security context comes from the same
# hardened-workload component, which this step proves only for the workloads it renders. The render
# is shared with the remote image scan (render_scan_overlays).
function check_trivy_config
    render_scan_overlays; or return 1
    for overlay in $scan_overlays
        if not test -s (build_render_path $overlay)
            echo "check_trivy_config: $overlay rendered nothing" >&2
            return 1
        end
    end
    set -l failed 0
    trivy config --config $trivy_policy --quiet --severity LOW,MEDIUM,HIGH,CRITICAL build/scan; or set failed 1
    trivy config --config $trivy_policy --quiet --severity LOW,MEDIUM,HIGH,CRITICAL services; or set failed 1
    test $failed -eq 0
end

# Every tracked lockfile of a known ecosystem, so a lockfile added later is scanned without an edit
# here; a run that found none is a failure, not a pass.
function lockfiles
    git ls-files --cached --others --exclude-standard -- '*uv.lock' '*pnpm-lock.yaml' '*package-lock.json' '*yarn.lock' '*gradle.lockfile' '*poetry.lock' '*Cargo.lock' '*go.sum' '*pom.xml' '*requirements*.txt'
end

function check_osv
    set -l files (lockfiles)
    if test (count $files) -eq 0
        echo "check_osv: no lockfile found, so nothing was checked" >&2
        return 1
    end
    set -l arguments
    for file in $files
        set -a arguments -L $file
    end
    osv-scanner scan source --config shared/configs/supply-chain/osv-scanner.toml $arguments
end

# Vulnerabilities, secrets and licences over the working tree (policy:
# shared/configs/supply-chain/trivy.yaml).
function check_trivy_fs
    trivy fs --config $trivy_policy --scanners vuln,secret,license .
end

# Trivy reads an npm package's licence from the installed modules. When they are missing or skipped it
# reports no licence for pnpm-lock.yaml and still exits 0, so the licences it did read are counted, at
# every severity: under the policy's severities a clean run lists none either.
function check_trivy_licences
    set -l report build/trivy-licences.json
    mkdir -p build; or return 1
    trivy fs --config $trivy_policy --quiet --scanners license --severity UNKNOWN,LOW,MEDIUM,HIGH,CRITICAL --exit-code 0 \
        --format json --output $report .; or return 1
    set -l read (yq -p json -oy '[.Results[] | select(.Class == "license" and .Target == "pnpm-lock.yaml") | .Licenses[]] | length' $report); or return 1
    if test "$read" = 0
        echo "check_trivy_licences: trivy read no licence for pnpm-lock.yaml, so no JavaScript licence was checked (run pnpm install; see the skip-dirs of $trivy_policy)" >&2
        return 1
    end
    echo "trivy-licences: $read licences read from pnpm-lock.yaml" >&2
end

# Every image the repository builds (one per services/*/Dockerfile, named <service>:dev by
# scripts/cluster/deploy/build_images.fish) must exist and pass: a missing image is a failure.
function check_trivy_images
    set -l files (dockerfiles)
    if test (count $files) -eq 0
        echo "check_trivy_images: no Dockerfile found, so nothing was scanned" >&2
        return 1
    end
    set -l failed 0
    for file in $files
        set -l image (path basename (path dirname $file)):dev
        trivy image --config $trivy_policy --quiet --scanners vuln,secret $image; or set failed 1
    end
    test $failed -eq 0
end

function check_style
    ruff check .; or return 1
    ruff format --check .
end

# The ast-grep rules (sgconfig.yml) over every Python file: no SQL in a string, no stream input or
# output in the refinement-processor core, no query started by its use case and no integration mark
# set in a test file. A run that found no Python file is a failure, not a pass.
function check_ast_grep_rules
    set -l files (git ls-files --cached --others --exclude-standard -- '*.py')
    if test (count $files) -eq 0
        echo "check_ast_grep_rules: no Python file found, so nothing was checked" >&2
        return 2
    end
    ast-grep scan
end

# sqlfluff (shared/configs/python/.sqlfluff) over every .sql file. sqlfluff exits 0 when it is
# given nothing to lint, so a run that found no .sql file is a failure here.
function check_sql_files
    set -l files (git ls-files --cached --others --exclude-standard -- '*.sql')
    if test (count $files) -eq 0
        echo "check_sql_files: no .sql file found, so nothing was checked" >&2
        return 2
    end
    uv run sqlfluff lint --config shared/configs/python/.sqlfluff $files
end

function build_client
    pnpm --dir services/console-client run build
end

# Run shard K of N of the processor's integration suite, balanced by processor_integration_seconds.
# The N shards share no file and together hold every file pytest collects.
function run_processor_integration --argument-names shard shard_count
    set -l pytest_run uv --directory services/refinement-processor run pytest -m integration
    set -l collected ($pytest_run --collect-only -q)
    if test $status -ne 0
        printf '%s\n' $collected >&2
        return 1
    end
    set -l files (string match -rg '^(.+?\.py)::' -- $collected | LC_ALL=C sort -u)
    if test (count $files) -eq 0
        echo "run_processor_integration: pytest collected no integration test file, so nothing was run" >&2
        return 1
    end

    set -l listed (string replace -r '=.*' '' -- $processor_integration_seconds)
    set -l timed
    for file in $files
        set -l seconds $processor_integration_unlisted_seconds
        if set -l index (contains -i -- $file $listed)
            set seconds (string replace -r '.*=' '' -- $processor_integration_seconds[$index])
        else
            echo "run_processor_integration: $file counted as $seconds s: add it to processor_integration_seconds" >&2
        end
        set -a timed "$seconds $file"
    end
    for file in $listed
        contains -- $file $files
        or echo "run_processor_integration: processor_integration_seconds lists $file, which pytest did not collect" >&2
    end

    set -l totals
    for index in (seq $shard_count)
        set -a totals 0
    end
    set -l chosen
    for line in (printf '%s\n' $timed | LC_ALL=C sort -k1,1nr -k2,2)
        set -l entry (string split -m 1 ' ' -- $line)
        set -l lightest 1
        for index in (seq $shard_count)
            test $totals[$index] -lt $totals[$lightest]; and set lightest $index
        end
        set totals[$lightest] (math $totals[$lightest] + $entry[1])
        if test $lightest -eq $shard
            set -a chosen $entry[2]
            echo "shard $shard/$shard_count: $entry[2] ($entry[1] s)" >&2
        end
    end
    # pytest given no file would run the whole suite.
    if test (count $chosen) -eq 0
        echo "run_processor_integration: shard $shard/$shard_count holds none of the "(count $files)" files" >&2
        return 1
    end
    echo "shard $shard/$shard_count: "(count $chosen)" files, $totals[$shard] s" >&2
    $pytest_run $chosen
end

# Deploy the working tree to nonprod.
function deploy_browser_cluster
    fish scripts/cluster/cluster.fish deploy
end

# The kernel's stall time since boot in microseconds, one line each: CPU, some tasks waiting; disk, some
# and all; memory, some and all. The totals are read because the averages in the same files look back
# 300 s at most, and sysstat keeps 10-minute means.
function read_stall_totals
    for counter in cpu:some io:some io:full memory:some memory:full
        set -l parts (string split : -- $counter)
        string replace -rf "^$parts[2] .*total=" '' </proc/pressure/$parts[1]
    end
end

# print_stall_time SECONDS TOTAL...: how long this machine stalled in the SECONDS since read_stall_totals
# printed the TOTALs.
function print_stall_time --argument-names seconds
    set -l before $argv[2..-1]
    set -l after (read_stall_totals)
    set -l waits "some tasks waited for CPU" "some tasks waited for disk" "all tasks waited for disk" \
        "some tasks waited for memory" "all tasks waited for memory"
    echo "this machine's stall time during the failed browser step of $seconds s, cluster checks included (/proc/pressure):"
    for index in (seq (count $waits))
        set -l stalled (math -s1 "($after[$index] - $before[$index]) / 1000000")
        echo "  $waits[$index]: $stalled s ("(math -s0 "100 * $stalled / $seconds")" %)"
    end
end

function run_browser_specs
    mkdir -p (path dirname $browser_report); or return 1
    # A report left by an earlier run would pass the check after a run that wrote none; an empty one
    # holds no test.
    printf '' >$browser_report; or return 1
    set -l only (string join '|' (string escape --style=regex -- $browser_required_titles))
    set -l totals (read_stall_totals)
    set -l started (date +%s)
    fish scripts/cluster/cluster.fish run -- \
        env PLAYWRIGHT_JSON_OUTPUT_NAME=$browser_report \
        pnpm --dir tests/browser exec playwright test $browser_spec_files --grep $only --retries=0 --reporter=list,json
    set -l result $status
    # A case can exceed its time limit because this machine stalled, with no change at fault.
    if test $result -ne 0
        print_stall_time (math "max(1, $(date +%s) - $started)") $totals
    end
    return $result
end

# Fast: the static checks, in the order the Constitution lists them.
if test $mode = fast; or contains -- other $parts
    step no-ignored-source check_no_ignored_source
    step ruff check_style
    step ast-grep check_ast_grep_rules
    step sql-files check_sql_files
    step mypy check_types
    step mypy-refinement-processor check_processor_types
    step mypy-transit-testing uv --directory shared/libs/container-fixtures/python run mypy src/transit_testing
    step mypy-event-log-client uv --directory shared/libs/event-log/python run mypy src/event_log_client
    step mypy-service-observability uv --directory shared/libs/observability/python run mypy src/service_observability
    step import-linter check_imports
    step import-linter-refinement-processor check_processor_imports
    step tsc pnpm --dir services/console-client exec tsc --noEmit
    step steiger pnpm --dir services/console-client exec steiger ./src --fail-on-warnings
    step eslint pnpm --dir services/console-client run lint
    step prettier pnpm --dir services/console-client run format:check
    step eslint-browser pnpm --dir tests/browser run lint
    step prettier-browser pnpm --dir tests/browser run format:check
    step tsc-browser pnpm --dir tests/browser exec tsc6 --noEmit
    step tsc-typescript-config pnpm --dir shared/configs/typescript exec tsc6 --noEmit
    step typescript-pins check_typescript_pins
    step gitleaks check_secrets
    step uv-lock-workspace uv lock --check
    step uv-lock-hfp-feed-ingest uv lock --check --project services/hfp-feed-ingest
    step uv-lock-refinement-processor uv lock --check --project services/refinement-processor
    step python-floor check_python_floor
    step image-digests uv run python scripts/checks/check_image_digests.py (repo_files)
    step workload-operators check_overlay deploy/overlays/nonprod/1-operators
    step workload-platform check_overlay deploy/overlays/nonprod/2-platform
    step workload-services check_overlay deploy/overlays/services
    step workload-nonprod-services check_overlay deploy/overlays/nonprod/3-services
    step workload-front check_overlay deploy/overlays/nonprod/4-front
    step workload-prod-flux check_overlay deploy/overlays/prod/0-flux
    step workload-prod-operators check_overlay deploy/overlays/prod/1-operators
    step workload-prod-platform check_overlay deploy/overlays/prod/2-platform
    step workload-prod-jobs check_overlay deploy/overlays/prod/3-jobs
    step workload-prod-services check_overlay deploy/overlays/prod/4-services
    step workload-prod-front check_overlay deploy/overlays/prod/5-front
    step exposed-services check_exposed_services
    step front-proxy-trust check_front_proxy_trust
    step service-accounts check_service_accounts
    step no-test-mode-in-real-overlays check_test_mode
    step no-ephemeral-kafka-in-prod check_no_ephemeral_kafka_in_prod
    step no-flag-service-in-prod check_no_flag_service_in_prod
    step no-prunable-data-in-prod check_no_prunable_data_in_prod
    step event-log-registry check_event_log
    step promtool check_prometheus
    step hadolint lint_dockerfiles
    step actionlint lint_workflows
    step trivy-config check_trivy_config
end

if contains -- other $parts
    step pytest-hfp-feed-ingest uv --directory services/hfp-feed-ingest run pytest
    step pytest-refinement-processor uv --directory services/refinement-processor run pytest
    step pytest-service-observability uv --directory shared/libs/observability/python run pytest
    # The ingest's integration tests run the patched broker.
    step build-broker-image fish scripts/cluster/deploy/build_images.fish mosquitto
    step pytest-hfp-feed-ingest-integration uv --directory services/hfp-feed-ingest run pytest -m integration
    step pytest-feed uv run pytest scripts/feed/tests
    step pnpm-install pnpm install --frozen-lockfile
    step vitest pnpm --dir services/console-client run test
    step vite-build build_client
    step schema-regen fish scripts/checks/check_schema_regen.fish
    step schema-compat fish scripts/checks/check_schema_compat.fish
end

if contains -- java $parts
    step gradle-check shared/configs/java/gradlew -p shared/configs/java check
end

if contains -- processor-integration $parts
    # The processor's integration tests run its own built image against a real Kafka and registry.
    step build-processor-image fish scripts/cluster/deploy/build_images.fish refinement-processor
    step pytest-refinement-processor-integration run_processor_integration $shard
end

# The same scan commands wherever they run. Trivy reads a Gradle licence from the Gradle cache, so in
# --full the tree scan belongs to the java part, after gradle-check has filled it.
if contains -- java $parts; or test $mode = scan
    # trivy-licences reads node_modules, and a run without the other part may start from a checkout.
    if not contains -- other $parts
        step pnpm-install pnpm install --frozen-lockfile
    end
    step osv-scanner check_osv
    step trivy-fs check_trivy_fs
    step trivy-licences check_trivy_licences
end

if test $mode = images -o $mode = scan
    step build-images fish scripts/cluster/deploy/build_images.fish
    step trivy-images check_trivy_images
end

if test $mode = scan -o $mode = remote-images
    step trivy-remote-images check_trivy_remote_images
end

if test $mode = browser
    step browser-cluster deploy_browser_cluster
    step browser-specs run_browser_specs
    step browser-report fish scripts/checks/check_browser_report.fish $browser_report $browser_required_titles
end

set -l ran $mode
set -q _flag_part; and set ran "$ran --part $_flag_part"
set -q _flag_shard; and set ran "$ran --shard $_flag_shard"
if test (count $gate_failed) -gt 0
    echo "gate: $ran failed: $gate_failed"
    exit 1
end
echo "gate: $ran passed"
