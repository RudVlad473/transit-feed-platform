# Audit: `scripts/checks/` and its callers (2026-12-20)

`scripts/checks/` holds 2042 lines of ours, 940 of them `gate.fish`. About 1050 can go. Without the move of the manifest rules to Rego, about 610 can go.

Scope: `scripts/checks/`, `.githooks/pre-commit`, the `gate:` tasks of `mise.toml`, `.github/workflows/`. Line counts are `wc -l`, comments and blanks included. Per-job counts are function plus its comment; the 104-line step list is counted separately.

Baseline: `mise run gate:fast` passed, 49 PASS, 134 s. `--full`, `--browser` and deploys were not run.

"Caught" means a real failure seen in the 12 failed `gate.yml` runs GitHub lists (`gh run list --status failure`, step names only, causes not read), or in commit messages and `.planning` summaries (regex search, not exhaustive). "none" means none found there, not that it never caught anything.

CI failures by step: trivy-images 3, pytest-refinement-processor-integration 2, hadolint 2, and one each of vite-build, tsc (three variants), trivy-remote-images, schema-regen, osv-scanner, gradle-check, build-processor-image, browser-specs, browser-report. **No manifest rule, digest check or event-log check appears.**

## Decisions for the user

1. **Move the manifest rules to conftest/Rego?** The design of 2026-12-12 (`docs/superpowers/specs/2026-12-12-cut-low-value-checks-design.md`) rejected this: "a second language and about the same amount of logic". The prototype does not bear out the second half: about 740 lines became a 289-line policy that passes the real renders and fails planted violations. The second language stands, and Rego fails open in a way I hit (below).
2. **Drop the browser report check?** It loses detection of a required test that was deleted or renamed.

## Verdicts per job

### gate.fish

| Job | Lines | Protects against | Caught | Verdict |
| --- | ---: | --- | --- | --- |
| header, argparse, mode and shard parsing | 63 | wrong invocation | n/a | KEEP, about 50 after V2 |
| overlay lists | 11 | an overlay left unchecked | none | DELETE most: the policy reads `build/scan/*.yaml`; one list or glob remains |
| browser spec and title lists | 16 | a required test not running | 1 (browser-report) | see V6 |
| shard seconds + `run_processor_integration` | 72 | unbalanced shards | n/a | NATIVE (V2) |
| `step` | 11 | a failure hidden by a later step | n/a | KEEP |
| `dockerfiles`, `lint_dockerfiles` | 11 | hadolint on nothing | 2 (hadolint itself) | NATIVE: `hadolint (git ls-files '*Dockerfile')`. With no file it exits 1 already (run) |
| `lint_workflows`, `workflow_files` | 16 | actionlint on nothing | none | NATIVE: bare `actionlint` (violating workflow exits 1, run). Loses the guard: with no workflow it exits 0 (run) |
| `repo_files` | 9 | scanning build output | n/a | DELETE with V4; `python-floor` can call `git ls-files` itself |
| `check_no_ignored_source` | 11 | an ignore rule hiding source (bug 154ea3e) | the founding bug | KEEP |
| `check_overlay` | 16 | workload spec, kubeconform | none | NATIVE: one `kubeconform build/scan/*.yaml` (not run in directory form) + V5 |
| `check_typescript_pins` | 25 | two versions of one npm package | none | KEEP. pnpm `catalogMode: strict` governs `pnpm add` only (docs), so a hand edit passes |
| `check_python_floor` | 33 | `requires-python` drifting from ruff's target | only planted | KEEP: the global Python rule asks for a test-held mirror |
| exposed services (2 functions) | 64 | something reachable from outside | none | EXTERNAL (V5) |
| `check_service_accounts` | 26 | pod that is never admitted | none | EXTERNAL (V5) |
| `check_test_mode` | 38 | test broker in prod | none (planted and in-development only) | EXTERNAL (V5) |
| `render_prod_stage`, 3 prod guards | 82 | data loss, flag service in prod | none | EXTERNAL (V5) |
| `check_front_proxy_trust` | 27 | spoofed client address | none (the planned red test only) | EXTERNAL (V5) |
| `check_event_log`, `check_prometheus` | 12 | see V5; bad Prometheus config | none | V5; `promtool` KEEP (already native) |
| type and import wrappers | 21 | types, layering | tsc yes; mypy none | DELETE the two one-line mypy wrappers; KEEP import functions, share `PYTHONPATH` |
| `check_secrets` | 5 | committed secret | none | KEEP |
| `build_render_path`, `render_scan_overlays` | 29 | stale renders scanned | n/a | KEEP, about 17: `rm -rf build/scan` replaces the trash/truncate branch (it is gitignored output) |
| `remote_images`, `check_trivy_remote_images` | 47 | CVEs in third-party images | 1 | KEEP: Trivy has no "images named in these files" mode (not verified against docs) |
| `check_trivy_config` | 19 | least privilege | yes (KSV findings) | KEEP |
| `lockfiles`, `check_osv` | 18 | vulnerable dependency | yes (cross-spawn, twice) | NATIVE: `osv-scanner scan source --config … -r .` found the same 4 lockfiles and package counts (723, 188, 105, 86), run |
| `check_trivy_fs` | 4 | vuln, secret, licence | none | KEEP |
| `check_trivy_licences` | 15 | Trivy reading no JS licence and passing | yes (0dda7f4) | KEEP |
| `check_trivy_images` | 15 | CVEs in our images | 3 | KEEP |
| `check_style` | 4 | lint | n/a | KEEP |
| `check_ast_grep_rules` | 11 | scan of nothing | guard: none | DELETE guard, call `ast-grep scan`. See fail-closed note |
| `check_sql_files` | 10 | lint of nothing | guard: none | DELETE guard, `sqlfluff lint (git ls-files '*.sql')`. Do **not** use `sqlfluff lint .`: it read 18 files instead of 9, ignoring `.gitignore` (run) |
| `build_client`, `deploy_browser_cluster` | 7 | nothing | n/a | DELETE, inline |
| stall-time report | 23 + 8 in caller | misreading a timeout as a bug | n/a (diagnostic) | DELETE; `/proc/pressure` can be read by hand |
| `uv lock --check --project <member>` (2 steps) | 2 | nothing extra | none | DELETE: the members share the root lock; root `uv lock --check` exits 1 on a changed member pin (run) |

Fail-closed note: the global rule says a check that did not run must fail. The `ast-grep`, `sqlfluff` and `actionlint` guards only matter if every file of a kind disappears. I count that as not worth 35 lines; keep them if you read the rule strictly.

### Other files and callers

| File | Lines | Caught | Verdict |
| --- | ---: | --- | --- |
| `check_event_log_registry.py` | 259 | only its own broken import | EXTERNAL (V5) |
| `check_image_digests.py` | 272 | none | EXTERNAL/NATIVE (V4) |
| `check_workload_spec.py` + `manifest_kind.py` | 205 | none | EXTERNAL (V5) |
| `check_schema_compat.fish` + compose | 134 | 1, during development | NATIVE (V3) |
| `check_schema_regen.fish` | 50 | 1 | KEEP: generate then `git diff` is already the native form |
| `check_browser_report.fish` | 58 | 1 | V6 |
| `trivy_policy.fish` | 5 | n/a | DELETE: set the variable in `gate.fish`, its only reader. `TRIVY_CONFIG` also works (run), but an unset env var would fail open (`exit-code` defaults to 0) |
| `ast-grep/rules/` | 119 | yes, in refactors | KEEP (this is tool config) |
| `.githooks/pre-commit` | 24 | | KEEP |
| `gate:` mise tasks | 26 | | KEEP |
| `gate.yml`, `supply-chain.yml` | 149 | | KEEP; matrix changes for V2 |

## Verified replacements, by lines removed against risk

All run on a copy or on rendered output under `build/audit-tmp/`, since removed. conftest 0.71.1 and kube-linter 0.8.3 were downloaded there with checksums checked; nothing was installed.

### V1. Deletions and one-liners: about -130, low risk

The DELETE and one-line NATIVE rows above.

### V2. Shards as CI matrix entries: about -87, low risk, proven

Shard 1 names one file, shard 2 names four, shard 3 `--ignore`s those five. On collection: 35 tests whole, 35 across shards, no difference; a mistyped path exits 4.

- Shard 1: `…upkeep_integration.py` (351 s)
- Shard 2: coupling, restart, drop_metrics, spark_session (342 s)
- Shard 3: everything else (353 s)

A new file lands in shard 3 by default, so nothing is silently dropped. Rebalancing means editing `gate.yml`. `--part processor-integration` passes the pytest arguments through instead of `--shard K/N`.

Dropping shards altogether is simpler but costs about 9 minutes: shard jobs took 8 to 9 min of a 14 min run; one job would be about 19 (estimated from the 1046 s suite).

**pytest-split: rejected.** It works (MIT), but it splits test files across groups (2 files with `duration_based_chunks`, 7 with `least_duration`), so module-scoped containers start twice; its README says the former does not work with `pytest-randomly`, which this repo uses.

### V3. Schema compatibility as a pytest: about -134 (+25 in the ingest's tests), low to medium risk, proven

`transit_testing` already has `kafka_bootstrap` and `registry_url` fixtures, and `registry_url` already runs `register-all`. A 25-line test (register twice, same ids, `check-compat`) passed in 25 s; with a required field added to `VehiclePosition.avsc` and `SCHEMA_BASELINE_REF=HEAD` it errored in fixture setup. It also removes the compose file's second copy of two image pins. It loses exit code 2 for "could not check" (pytest still fails). It then runs in `pytest-hfp-feed-ingest-integration`, the same CI part.

### V4. Image digests by ast-grep + conftest: about -210, medium risk, prototyped

Three ast-grep rules (38 lines) and a Dockerfile policy (14 lines). Clean tree passes; planted YAML `image:`, Python `DockerContainer` (literal and variable), Java `DockerImageName.parse` across lines and `FROM alpine:3` all fail.

Gaps to close or accept:

- `*_IMAGE(S)` env values in block scalars are **not** caught (planted, passed). The vendored Strimzi operator manifest depends on this; it needs about 8 lines of Rego over that file.
- `skaffold.yaml` is ignored whole.
- `.kt`/`.kts`, unparsable files and "found no reference" are not handled.
- The compose file was not exempted or tested separately (it goes with V3).

No existing alternative: hadolint has no digest rule (the script's header; not re-checked). Renovate (`pinDigests`) adds and updates digests but is not a gate (docs), so it removes no lines.

### V5. Manifest and event-log rules in one conftest policy: about -440, medium to high risk, prototyped

One command over the renders: `conftest test --combine -p policy --data contracts/event-log.json --data deploy/server/front-proxy/networks.yaml build/scan/*.yaml`. The real renders give 24 of 24 passing in under 2 s. Planted violations failed for: workload resources, probes, literal credential, KafkaNodePool resources, Secret, PEM, missing ServiceAccount, NodePort, extra proxy flag, test mode, flag service, ephemeral volume, unpruned PVC and pool, topic partition mismatch.

Not planted: Ingress and Kafka-listener exposure, route backend and match, ExternalName, topicOperator resources, missing or unrecorded topic, auto-create, the "renders no X" guards.

Not in the prototype: topic-name pattern, null fields in the record, the partitioner literal in `producer.py` (an ast-grep rule, about 10 lines), subject schema files existing (`register-all` fails on a missing file in `--full` only), and the unparsable-input report (conftest should fail itself; not run).

**Rego pitfall hit during the prototype:** `not complete(x.o.spec.resources)` passed a KafkaNodePool with no `resources`, because an undefined argument voids the whole rule. The fix is `object.get(…, {})`. Every rule needs a violating input, as the gate's own comments already require of yq.

Cost: conftest (Apache-2.0, 0.71.1 released 2026-10-06, `aqua:` in the mise registry), one `mise.toml` pin, the user's approval.

Alternatives: **kube-linter** (Apache-2.0) was run: it covers ServiceAccount, resources, probes and credential env, but reports 8 probe findings on Job and CronJob that need annotations, and leaves every other rule; adopting it as well as conftest is not worth a second tool. **kyverno CLI** was not tried. Trivy has no probe or committed-Secret finding (script header, not re-run).

### V6. Browser report: about -75, medium risk

`eslint-plugin-playwright` with `--max-warnings 0` already fails `test.skip`, static and conditional, and `test.only` (run through `eslint --stdin`). `--retries=0` rules out flaky. What only the script adds: a required title that is **absent**. Replacing the title list with a `@gate` tag and `--grep @gate` loses that. If VER-09/VER-10 traceability matters, KEEP. A runtime `testInfo.skip()` was not tried.

## Step runner and CI candidates: no change

| Candidate | Finding |
| --- | --- |
| mise `depends` | Run (mise 2026.10.3): the default stops at the first failure and cancels the rest; `-c` runs all and lists the failed. But one task costs about 3 TOML lines against 1 step line, and output interleaves. Lines would grow. It would give parallelism, which is a speed question; no timing claim here |
| lefthook | Docs only, not run. Parallel jobs and staged-file globs; replaces a 24-line hook and `step`, adds a tool, and CI would need `lefthook run` |
| pre-commit (the tool) | Not evaluated beyond the same argument as lefthook |
| GitHub Actions matrix | Already used for parts; V2 uses it for shards |
| Gradle tasks | `gradle-check` is already one line; nothing to move |
| `uv lock --check` | Already used; see the duplicate steps |

## Target layout

```text
scripts/checks/
  gate.fish                 about 460  (from 940)
  check_schema_regen.fish   50
  ast-grep/rules/           about 155  (119 + 3 digest rules)
  policy/manifests.rego     about 290
  policy/dockerfile.rego    about 25
services/hfp-feed-ingest/…/tests/integration/test_schema_compat.py   about 25
.github/workflows/gate.yml  about +6
```

| | Lines in `scripts/checks/` |
| --- | ---: |
| today | 2042 |
| all of V1 to V6 | about 980 |
| without V5 (no Rego for manifests) | about 1430 |

These are estimates from the counted blocks and prototype sizes, not from a finished rewrite.

Suggested order: V1, V2, V3; then ask for conftest and do V4 and V5 together; V6 on the answer. Each change also touches `CONSTITUTION.md`, `GATE.md`, the `pyproject.toml` and Dockerfile comments that name steps, and ends with `rushmore update`. A new `policy/` folder is checked against `scripts/router.md` (it is the repository's own rules, so `checks/`).

## Appendix: prototypes

### `manifests.rego`

```rego
package main

import rego.v1

objects := [{"file": f.path, "o": f.contents} | some f in input; f.contents.kind]

prod := [x | some x in objects; contains(x.file, "overlays-prod-")]

real := [x | some x in objects; not contains(x.file, "overlays-nonprod-3-services")]

id(o) := sprintf("%s/%s", [o.kind, o.metadata.name])

repo(image) := regex.replace(regex.replace(regex.replace(image, "@.*", ""), ".*/", ""), ":.*", "")

images(o) := {v | walk(o, [_, n]); v := n.image; is_string(v)}

env_names(o) := {upper(e.name) | walk(o, [_, n]); some e in n.env}

config_keys(o) := {upper(k) | o.kind == "ConfigMap"; some k, _ in o.data}

named(o, word) if contains(o.metadata.name, word)

named(o, word) if {
	some v in o.metadata.labels
	v == word
}

# test mode
deny contains sprintf("%s %s: test broker or TEST_ENVIRONMENT", [x.file, id(x.o)]) if {
	some x in real
	test_mode(x.o)
}

test_mode(o) if named(o, "mosquitto")

test_mode(o) if "TEST_ENVIRONMENT" in config_keys(o)

test_mode(o) if "TEST_ENVIRONMENT" in env_names(o)

test_mode(o) if {
	some i in images(o)
	regex.match("^(eclipse-)?mosquitto$", repo(i))
}

# no flag service in prod
deny contains sprintf("%s %s: flag service", [x.file, id(x.o)]) if {
	some x in prod
	flag(x.o)
}

flag(o) if named(o, "flipt")

flag(o) if "FLAG_SERVICE_URL" in config_keys(o)

flag(o) if "FLAG_SERVICE_URL" in env_names(o)

flag(o) if {
	some i in images(o)
	repo(i) == "flipt"
}

# no ephemeral Kafka in prod
deny contains sprintf("%s %s: storage is ephemeral", [x.file, id(x.o)]) if {
	some x in prod
	x.o.kind == "KafkaNodePool"
	walk(x.o.spec.storage, [_, n])
	n.type == "ephemeral"
}

deny contains "prod renders no KafkaNodePool" if count([1 | some x in prod; x.o.kind == "KafkaNodePool"]) == 0

# no prunable data in prod
data_kinds := {"PersistentVolumeClaim", "Namespace", "CustomResourceDefinition", "Kafka", "KafkaNodePool", "KafkaTopic"}

deny contains sprintf("%s %s: not marked prune: disabled", [x.file, id(x.o)]) if {
	some x in prod
	x.o.kind in data_kinds
	object.get(x.o, ["metadata", "annotations", "kustomize.toolkit.fluxcd.io/prune"], "") != "disabled"
}

deny contains sprintf("prod renders no %s", [k]) if {
	some k in {"PersistentVolumeClaim", "Namespace"}
	count([1 | some x in prod; x.o.kind == k]) == 0
}

# service accounts exist in the same render
deny contains sprintf("%s %s: no ServiceAccount %s", [x.file, id(x.o), sa]) if {
	some x in objects
	x.o.kind in {"Deployment", "Job", "CronJob"}
	walk(x.o.spec, [_, n])
	sa := n.serviceAccountName
	count([1 | some y in objects; y.file == x.file; y.o.kind == "ServiceAccount"; y.o.metadata.name == sa]) == 0
}

# every workload container: resources, probes, no literal credential
workload_kinds := {"Deployment", "StatefulSet", "DaemonSet", "Job", "CronJob"}

pod(o) := o.spec.template.spec if o.kind != "CronJob"

pod(o) := o.spec.jobTemplate.spec.template.spec if o.kind == "CronJob"

containers := [{"o": x.o, "c": c, "init": k == "initContainers"} |
	some x in objects
	x.o.kind in workload_kinds
	some k in ["containers", "initContainers"]
	some c in pod(x.o)[k]
]

deny contains sprintf("%s/%s: resources incomplete", [id(x.o), x.c.name]) if {
	some x in containers
	not complete(object.get(x.c, ["resources"], {}))
}

deny contains sprintf("%s/%s: no %s", [id(x.o), x.c.name, p]) if {
	some x in containers
	not x.init
	x.o.kind in {"Deployment", "StatefulSet", "DaemonSet"}
	some p in ["readinessProbe", "livenessProbe"]
	not x.c[p]
}

deny contains sprintf("%s/%s: env %s has a literal value", [id(x.o), x.c.name, e.name]) if {
	some x in containers
	some e in x.c.env
	regex.match("(?i)PASSWORD|PASSWD|SECRET|TOKEN|API_KEY|APIKEY|PRIVATE_KEY|CREDENTIAL", e.name)
	object.get(e, ["value"], "") != ""
	not e.valueFrom
}

deny contains "no workload in the input" if count(containers) == 0

# Strimzi resources, committed secrets, PEM
complete(r) if {
	r.requests.cpu
	r.requests.memory
	r.limits.cpu
	r.limits.memory
}

deny contains sprintf("%s: resources incomplete", [id(x.o)]) if {
	some x in objects
	x.o.kind == "KafkaNodePool"
	not complete(object.get(x.o, ["spec", "resources"], {}))
}

deny contains sprintf("%s: topicOperator resources incomplete", [id(x.o)]) if {
	some x in objects
	x.o.kind == "Kafka"
	op := x.o.spec.entityOperator.topicOperator
	not complete(object.get(op, ["resources"], {}))
}

deny contains sprintf("%s: committed secret", [id(x.o)]) if {
	some x in objects
	x.o.kind == "Secret"
	some k in ["data", "stringData"]
	count(x.o[k]) > 0
}

deny contains sprintf("%s: PEM header", [id(x.o)]) if {
	some x in objects
	x.o.kind == "ConfigMap"
	some v in x.o.data
	contains(v, "-----BEGIN")
}

# exposure, each environment on its own
environments := {
	"nonprod stack": ["overlays-nonprod-2-platform", "stacks-services", "overlays-nonprod-4-front"],
	"nonprod": ["overlays-nonprod-2-platform", "overlays-nonprod-3-services", "overlays-nonprod-4-front"],
	"prod": ["overlays-prod-2-platform", "overlays-prod-4-services", "overlays-prod-5-front"],
}

of(files) := [x.o | some x in objects; some f in files; endswith(x.file, sprintf("%s.yaml", [f]))]

exposed(o) := o.metadata.name if {
	o.kind == "Service"
	o.spec.type in {"NodePort", "LoadBalancer"}
}

exposed(o) := id(o) if o.kind in {"Ingress", "IngressRouteTCP", "IngressRouteUDP", "TraefikService"}

exposed(o) := "Kafka listener" if {
	o.kind == "Kafka"
	some l in o.spec.kafka.listeners
	l.type != "internal"
}

deny contains sprintf("%s: exposed %v", [env, got]) if {
	some env, files in environments
	got := {e | some o in of(files); e := exposed(o)}
	got != {"console-server", "traefik"}
}

fronts := ["overlays-nonprod-4-front", "overlays-prod-5-front"]

deny contains sprintf("%s: route backend or match", [f]) if {
	some f in fronts
	some o in of([f])
	o.kind == "IngressRoute"
	some r in o.spec.routes
	bad_route(r)
}

bad_route(r) if count(object.get(r, "services", [])) == 0

bad_route(r) if {
	some s in r.services
	s.name != "console-server"
}

bad_route(r) if {
	not contains(r.match, "&& Path(")
	not contains(r.match, "&& !PathRegexp(`;`)")
}

deny contains sprintf("%s: no IngressRoute", [f]) if {
	some f in fronts
	count([1 | some o in of([f]); o.kind == "IngressRoute"]) == 0
}

deny contains sprintf("%s: console-server is not the ExternalName", [f]) if {
	some f in fronts
	count([1 |
		some o in of([f])
		o.kind == "Service"
		o.metadata.name == "console-server"
		o.spec.type == "ExternalName"
		o.spec.externalName == "console-server.hsl-platform.svc.cluster.local"
		o.spec.ports[_].port == 8080
	]) == 0
}

# front proxy trust
trusted := concat(",", [sprintf("%s/32", [n.proxyAddress]) | some n in data.networks; n.proxyAddress])

deny contains sprintf("%s: Traefik proxyprotocol flags %v", [f, flags]) if {
	some f in fronts
	flags := {a | some o in of([f]); o.kind == "Deployment"; o.metadata.name == "traefik"; some c in o.spec.template.spec.containers; some a in c.args; contains(lower(a), "proxyprotocol")}
	flags != {sprintf("--entrypoints.%s.proxyprotocol.trustedips=%s", [e, trusted]) | some e in ["web", "websecure"]}
}

# event log against the topic manifests
topics := [x.o | some x in objects; x.file == topic_file; x.o.kind == "KafkaTopic"]

topic_file := f if {
	some x in objects
	f := x.file
	endswith(f, "overlays-nonprod-2-platform.yaml")
}

recorded := {t.name: t | some t in data.topics; t.created_in_phase in {1, 3, 4}}

deny contains sprintf("%s: not recorded", [id(o)]) if {
	some o in topics
	not recorded[o.metadata.name]
}

deny contains sprintf("recorded topic %s: no KafkaTopic", [n]) if {
	some n, _ in recorded
	count([1 | some o in topics; o.metadata.name == n]) == 0
}

retention(t) := t.retention_ms if t.retention_ms

retention(t) := t.retention_days * 86400000 if not t.retention_ms

wanted(t) := {
	"partitions": sprintf("%v", [t.partitions]),
	"retention.ms": sprintf("%d", [retention(t)]),
	"retention.bytes": sprintf("%d", [t.retention_bytes]),
	"message.timestamp.type": t.timestamp_type,
}

found(o, "partitions") := sprintf("%v", [o.spec.partitions])

found(o, k) := sprintf("%v", [o.spec.config[k]]) if k != "partitions"

deny contains sprintf("%s: %s differs from the record (%s)", [id(o), k, v]) if {
	some o in topics
	some k, v in wanted(recorded[o.metadata.name])
	object.union({"x": null}, {"x": found(o, k)}).x != v
}

deny contains sprintf("%s: auto.create.topics.enable is not false", [id(x.o)]) if {
	some x in objects
	x.o.kind == "Kafka"
	sprintf("%v", [object.get(x.o, ["spec", "kafka", "config", "auto.create.topics.enable"], true)]) != "false"
}
```

### `rules.yml`

```yaml
id: yaml-image-digest
language: yaml
severity: error
message: image reference without @sha256 digest
ignores: ["**/skaffold.yaml"]
rule:
  kind: block_mapping_pair
  all:
    - has: {field: key, regex: ^image$}
    - has: {field: value, kind: flow_node}
    - not: {has: {field: value, has: {kind: flow_mapping}}}
    - not: {has: {field: value, regex: '@sha256:[0-9a-f]{64}["'']?$'}}
    - not:
        inside:
          kind: block_mapping
          has: {kind: block_mapping_pair, regex: '^imagePullPolicy: Never'}
---
id: python-image-digest
language: python
severity: error
message: DockerContainer image must be one literal with a digest
rule:
  pattern: DockerContainer($IMAGE $$$)
constraints:
  IMAGE:
    not:
      regex: '@sha256:[0-9a-f]{64}|^"(mosquitto|refinement-processor):dev"$'
---
id: java-image-digest
language: java
severity: error
message: DockerImageName.parse needs one literal with a digest
rule:
  pattern: DockerImageName.parse($IMAGE)
constraints:
  IMAGE:
    not:
      regex: '@sha256:[0-9a-f]{64}'
```

### `docker.rego`

```rego
package main

import rego.v1

stages := {lower(i.Value[2]) | some i in input; i.Cmd == "from"; count(i.Value) == 3}

deny contains sprintf("FROM %s has no digest", [image]) if {
	some i in input
	i.Cmd == "from"
	image := i.Value[0]
	image != "scratch"
	not lower(image) in stages
	not regex.match("@sha256:[0-9a-f]{64}$", image)
}
```
