---
phase: 04-live-map-hardening
plan: 36
subsystem: tooling
tags: [mise, scripts, trials, decision]
status: complete
# Measured: three work commits (dc5ceff, a3e8fa4, 59134a1); the final docs commit that holds the state files follows plan_head_after, as in 04-24.
commits: 3
plan_head_before: fea150a1d3eda31067f490074c451b91a872ed5f
plan_head_after: 59134a1fb97f3dc119caaf828f52cb653fc6d811
actuals:
  tokens: 11500   # chars/4 over the files changed (the SUMMARY, 45,123 chars, and a 14-line STATE.md edit)
  tasks: 3
  commits: 3
requires:
  - phase: 04-live-map-hardening (plan 24)
    provides: "the inventory and the one-off verdicts"
provides:
  - "trials of the pinned-tool candidates of the todo's replacement list"
  - "facts for each new-tool candidate (not installed)"
  - "the decision table Q1 to Q10 with the answers the orchestrator recorded under the user's standing instruction (not the user's own answers), read by plans 04-25 to 04-29 and 04-35"
affects: [04-25, 04-26, 04-27, 04-28, 04-35]
key-decisions:
  - "Q1 1, Q2 1, Q3 1, Q4a 1, Q4b 1, Q4c 1, Q5 1, Q6 1, Q7 2, Q9 1, Q10 1, recorded by the orchestrator; Q7 2 keeps check_console_assets.fish with a nonprod:console-assets task"
  - "No new tool approved: kube-linter, conftest and the Schema Registry Gradle plugin stay uninstalled; 04-27 and 04-28 write header notes only"
---

# Phase 4 Plan 36: Trials of the script replacements and the decision table Summary

Each candidate below was run over a violating and a clean input with the tool that could replace it. Nothing was installed, pinned, deleted or swapped; the scratch inputs lived in `build/04-36/` (gitignored). The tree is at `fea150a`.

## Trials

Each row: the command, the exit status, what it printed, and whether the tool holds every rule of the script.

### Group 1: manifest and repository checks

#### `repo_tree.py` (16 lines) against `git ls-files`: HOLDS, with one flag and a pathspec

The script walks the tree and skips six directory names at any depth (`.planning`, `docs`, `node_modules`, `.git`, `build`, `.venv`). Its two callers are `check_python_pins.py` and `check_image_digests.py`.

```text
git ls-files --cached --others --exclude-standard -- . ':(exclude,glob)**/.planning/**' ':(exclude,glob)**/docs/**' \
  ':(exclude,glob)**/node_modules/**' ':(exclude,glob)**/.git/**' ':(exclude,glob)**/build/**' ':(exclude,glob)**/.venv/**'
exit 0, 461 paths
repo_tree.iter_files(".")  ->  1,175 paths
```

The 714 extra paths of the walk are all gitignored files (`.gradle/`, `.claude/settings.local.json`, `.gsd/`); `comm` of the walk minus the 714 ignored files against the git list printed 0 differing lines. So the git list holds the same set, and the walk reads 714 files no rule is about.

- Without `--others` the list drops a file that is not yet added: a probe `scripts/checks/zz_untracked_probe.py` was listed by `--cached --others` (1) and not by `--cached` alone (0); the walk lists it. The flag matters for a gate run before `git add` (removed after the probe).
- The `docs` and `.planning` excludes are still needed: git lists 448 files there that the script skips.
- Not tried: a tracked file deleted from the working tree (`--cached` lists it and a reader would fail); the fix would be `--deleted` filtering, unmeasured.
- Verdict: **replaceable by one `git ls-files` call with the six excludes.** The module goes with its two callers' import; each caller gains one subprocess call. If Q3 deletes `check_python_pins.py` and the ast-grep verdict below replaces `check_image_digests.py`, the module has no caller left.

#### `check_test_mode.py` (80 lines) against one `yq` expression: HOLDS every rule, exit status moves to the gate

Inputs: the three real overlays rendered with `kustomize build` (57 objects, 19,157 lines); the violating copy added, with `yq -i`, a lower-case `test_environment` key to ConfigMap `prometheus-config-bdbmc5t7bm`, a `TEST_ENVIRONMENT` env entry to `console-server`, an `eclipse-mosquitto:2.0@sha256:abc` image to `schema-registry` and the label `app: mosquitto` to `strimzi-cluster-operator`.

```text
clean      script: exit 0   "checked 57 objects"           yq: exit 0, no output
violating  script: exit 1   4 lines                          yq: exit 0, the same 4 keys
  ConfigMap/prometheus-config-bdbmc5t7bm: data sets TEST_ENVIRONMENT
  Deployment/console-server: env sets TEST_ENVIRONMENT
  Deployment/schema-registry: runs the test broker's image   (the script's line also names the image)
  Deployment/strimzi-cluster-operator: is named or labelled as the test broker
name "my-mosquitto-thing" (substring rule): both flag it
wall time over the real render: script 1.28 s (uv run), yq 0.25 s
```

The expression (`yq e -N --from-file test-mode.yq`), which 04-27 or 04-28 can paste:

```yq
select(.kind != null) | (
  (select(((.metadata.name // "") | test("mosquitto")) or ((.metadata.labels // {}) | to_entries | map(select(.value == "mosquitto")) | length > 0))
    | .kind + "/" + (.metadata.name // "<unnamed>") + ": is named or labelled as the test broker"),
  (select(.kind == "ConfigMap" and ((.data // {}) | keys | map(select(upcase == "TEST_ENVIRONMENT")) | length > 0))
    | .kind + "/" + (.metadata.name // "<unnamed>") + ": data sets TEST_ENVIRONMENT"),
  (select([.. | select(tag == "!!map" and has("env")) | .env | select(tag == "!!seq") | .[] | select((.name // "") | upcase == "TEST_ENVIRONMENT")] | length > 0)
    | .kind + "/" + (.metadata.name // "<unnamed>") + ": env sets TEST_ENVIRONMENT"),
  (select([.. | select(tag == "!!map" and has("image")) | .image | select(tag == "!!str") | select(sub("@.*"; "") | sub(".*/"; "") | sub(":.*"; "") | test("^(eclipse-)?mosquitto$"))] | length > 0)
    | .kind + "/" + (.metadata.name // "<unnamed>") + ": runs the test broker's image")
)
```

- yq never exits non-zero on a finding: `gate.fish` must fail on non-empty output (`test -z "$found"`), and its existing "rendered nothing" guard replaces the script's exit 2.
- Five traps met while writing it: `-f` is `--front-matter`, not a file (use `--from-file`; with `-f` the first document is echoed back and the exit is 0, a silent pass); `-N` with `-i` strips the `---` separators and corrupts a multi-document file; `a as $x | b` returns `a` when `b` is empty; a comma binds tighter than a pipe, so each branch needs parentheses; `X | . == "a" or . == "b"` silently matched nothing, and `test("^(a|b)$")` fixed it. The failure mode is a check that passes without checking, so a violating input is the only proof of the expression.
- Not run: a mixed-case spelling (`Test_Environment`); the trial used a lower-case ConfigMap key and an upper-case env entry, and the expression upper-cases both before comparing.
- Verdict: **replaceable by the expression above plus a non-empty-output test in `gate.fish`**; the 80-line script goes.

#### `check_image_digests.py` (244 lines) against `ast-grep` 0.45.3: HOLDS YAML, Java and Python literals; does not hold Dockerfile, the `_IMAGES` block scalars or the empty-scan guard

Inputs under `build/04-36/ig/`: an unpinned `Dockerfile`, a YAML with a pinned image, an unpinned image, a first-party `imagePullPolicy: Never` image, a quoted unpinned image and a `STRIMZI_KAFKA_IMAGES` block scalar, a `skaffold.yaml` with one listed and one unlisted `localhost:5111/` artifact, a Java file with a pinned, an unpinned, a first-party (`mosquitto:dev`) and a variable `DockerImageName.parse`, and a Python file with a pinned, an unpinned and a variable `DockerContainer`.

```text
script over the scratch folder: exit 1, 9 violations, "checked 15 references"
  Dockerfile:1, Probe.java:3 and :5 (variable), bad.yaml:12, :17 and :22 (block scalar line),
  probe_dc.py:4 and :5 (variable), skaffold.yaml:6 (the unlisted artifact)
ast-grep run -l dockerfile -p 'FROM $A' Dockerfile   exit 2  "dockerfile is not supported!"   (also -l Dockerfile)
```

| Reference kind | ast-grep rule tried | Result (exit 1 each, findings only) |
|---|---|---|
| Dockerfile `FROM` | none possible | **`dockerfile` is not a language of ast-grep 0.45.3** (exit 2 above; a custom language needs a compiled tree-sitter library, a new artifact). Stage aliases, `scratch` and `${ARG}` handling are not expressible without it. hadolint, already pinned, has no digest rule (not run). |
| YAML `image:` | `block_mapping_pair` with key `image` and a value not ending in `@sha256:<64 hex>` | pinned line passed; lines 12, 14, 17 flagged. With the `imagePullPolicy: Never` exemption (a sibling pair under `inside`) line 14 is exempt: flagged lines are 12 and 17 only |
| `skaffold.yaml` exemption | value regex of the five first-party names under `localhost:5111/`, `inside` a pair named `artifacts` (`stopBy: end`) | listed artifact exempt, `unknown-thing` flagged (line 6). The script also requires the file to be named `skaffold.yaml` and the list to sit under `build`; a `files:` glob would do the first, the second was dropped in the trial |
| Java `DockerImageName.parse` | `pattern: DockerImageName.parse($ARG)` not having (`stopBy: end`) a `string_literal` ending in a digest | pinned passes; unpinned (3), `mosquitto:dev` (4, needs a literal exemption list) and variable (5) flagged. Without `stopBy: end` the pinned call was flagged wrongly |
| Python `DockerContainer` | the same shape with `kind: string` | pinned passes; unpinned (4) and variable (5) flagged |
| `_IMAGE`/`_IMAGES` env block scalars | not expressible | the script flags a line of `STRIMZI_KAFKA_IMAGES` (bad.yaml:22); ast-grep matches the scalar as one node, and a per-line rule needs a negative lookahead: `ast-grep scan` refuses the rule ("Cannot parse rule", exit 8), Rust regex has no lookaround |
| `--min-refs` guard and parse-failure reporting | none | ast-grep reports no "found nothing" and no unparsable file; both stay as a gate-side check |

- Verdict: **partly replaceable**. Three of five reference kinds, with their exemptions, are one rule each (plus a rule test each, since the script's tests are going), but the Dockerfile `FROM` and the block-scalar `_IMAGES` lines (the Strimzi operator's image lists, read from the script's `_IMAGE`/`_IMAGES` branch) have no ast-grep form, and so the script stays for those two unless a Dockerfile grammar is approved. A split (rules for three kinds, script for two) leaves two mechanisms for one rule; the table gives the cost, the plan 04-27 decision follows Q4.

#### `check_python_pins.py` (210 lines) against `uv lock --check` (uv 0.13.1; `gate.fish` already runs it in three steps beside `python-pins`)

Inputs: `build/04-36/uv/`, a copy of the root `pyproject.toml`, `uv.lock` and the two service `pyproject.toml` files; `--offline`.

| Case | `uv lock --check` | `check_python_pins.py` |
|---|---|---|
| baseline, clean | exit 0 | exit 0, "checked 39 references" |
| A1 `pyyaml>=6.0.4`, lock not regenerated | exit 1 "needs to be updated" | exit 1 "pyyaml>=6.0.4 is not pinned as name==version" |
| A2 the same, lock regenerated with `uv lock` | **exit 0** | exit 1 |
| B1 `requires-python = ">=3.12"` against ruff's `py313`, lock stale | exit 1 | exit 1 "differs from >=3.13" |
| B2 the same, lock regenerated | **exit 0** | exit 1 |
| C PEP 723 block `requests>=2.0` in a script | **exit 0** (a script is not in the lock) | exit 1 `probe_script.py: requests>=2.0 is not pinned` |
| E a pyproject with dependencies and no `uv.lock` beside it, not a member | **exit 0** | exit 1 "no uv.lock beside it" |

So `uv lock --check` catches a specifier change only until someone runs `uv lock`; it never sees a `>=` the lock then satisfies, a Python floor that differs from ruff's `target-version`, or a PEP 723 block. Six scripts carry such a block today (`manage_schema_registry.py`, `sample_hfp.py`, `analyse_report_capture.py`, `publish_scenario.py`, `generate_python_models.py`, `load_recorded_hfp.py`). Verdict: the `name==version` policy is the user's (Q3); `uv lock --check` replaces none of the script's four mechanisms, and what it duplicates is only A1 and B1 while the lock is stale. The mirror of the floor, the PEP 723 blocks and the no-lock case are what is left to trim to.

#### `check_event_log_registry.py` (249 lines): a reading, each rule marked (not run)

| # | Rule | One `yq` query? |
|---|------|-----------------|
| 1 | a topic name matches `[drill.]<ns>.<noun>[.<window>].v<N>` in lowercase | yes (`test()`) |
| 2 | each `KafkaTopic` is recorded in `contracts/event-log.json` | yes, with `load("contracts/event-log.json")` in `eval-all` |
| 3 | the recorded `created_in_phase` is in {1, 3, 4} | yes |
| 4 | `spec.partitions`, `retention.ms` (from `retention_ms` or `retention_days` times 86,400,000), `retention.bytes` and `message.timestamp.type` equal the record | yes (arithmetic and string compare) |
| 5 | each recorded topic of a checked phase has no null decided field, has a retention and is created by some `KafkaTopic` | yes (a set difference of two name lists) |
| 6 | the `Kafka` resource sets `auto.create.topics.enable` to false | yes |
| 7 | every `"partitioner"` string in a dict literal of `event_log.py` equals `producer_partitioner` of the record | **no**: it reads Python source. ast-grep could find the literal but the comparison with the JSON needs a second tool |
| 8 | each subject of a checked phase names a schema file that exists | **no** in yq alone: file existence is a shell `test -f` over a yq list |
| 9 | exit 2 when the input holds no `KafkaTopic` | **no**: yq prints nothing, so the gate must count |
| 10 | `kind: List` documents are flattened (`flatten` from `check_workload_spec.py`) | yes (`.items[]`) |

Rules 1 to 6 and 10 fit queries of the style above (and carry its five traps); rules 7 to 9 do not, so a yq-only replacement leaves three rules for the gate or a conftest policy. That is the new-tool trigger of Q4b, and nothing here shows that conftest would hold rules 7 and 8 either (a Rego policy reads JSON and YAML, not Python source).

### Group 2: generators and deploy helpers

#### `generate_python_models.py` (87 lines) against dataclasses-avroschema's own command line: the locked version has none; the render step alone is replaceable

```text
uv run --no-project --with dataclasses-avroschema==0.71.3 --with fastavro==1.13.1 python -I -c "<entry points>"
  version 0.71.3, entry points: []   Provides-Extra: cli, faker, faust, pydantic
  Requires-Dist: dc-avro (>=0.6.4) ; extra == "cli"         (dc-avro and typer are not in uv.lock)
ModelGenerator.render_files(sorted schemas/*.avsc)   exit 0   (prints a deprecation warning: use `render` with a generator)
  after the script's header line and trailing-whitespace strip: byte-identical to the committed events.py (True; diff exit 0)
```

- The CLI is the separate package `dc-avro`, reachable only through the `cli` extra, so trying it means installing two packages that the lock does not hold; **not trialled** (this plan installs nothing). Its documented purpose is the same `render_files` call, which was run through the locked library and matches the committed file.
- What the CLI would not replace: the script's header and whitespace normalisation (the output must be a pure function of the schemas for `check_schema_regen.fish`), the empty `__init__.py`, and the faithfulness check (`unfaithful_records`: each model's own schema, parsed by fastavro, against its `.avsc`), which has no library equivalent.
- Verdict: **keep.** A CLI saves about the 8 lines that call `ModelGenerator`; the other ~70 lines stay or move into the gate. `dc-avro` was not looked up for release date or checksum, so it is not offered in Q4.

#### `stages.fish` (54 lines): keep

`rg` shows `scripts/cluster/lifecycle/deploy.fish:83` runs `for part in stages registry_subjects` (sourcing both) and `:180` calls `finish_stages`. Still needed; nothing to trial.

#### `check_console_assets.fish` (62 lines): the deploy kept the bundle in step in every case tried

`skaffold.yaml` tags each image by `inputDigest` (a content hash of its inputs, so an edit gets a new tag and a rollout) and `skaffold run` returns after `Deployments stabilized`. The check was run four times, each as `cluster.fish run -- fish scripts/cluster/deploy/check_console_assets.fish`:

| # | State | Deploy | Check exit | Last line |
|---|-------|--------|------------|-----------|
| 1 | tree at HEAD, cluster as plan 04-24 left it | none | 0 | `match: the cluster serves index-BCiWFE5t.css index-CyYNIcx-.js` |
| 2 | one `console.info(...)` added to `services/console-client/src/app/main.tsx` | none | **1** | `differ: the cluster serves ... index-CyYNIcx-.js; the build has ... index-BJ3OxWXM.js` |
| 3 | the same edit | `cluster.fish deploy`, exit 0, 99 s, `Deployments stabilized in 21.779 seconds` | 0 | `match: ... index-BJ3OxWXM.js` |
| 4 | the edit reverted with `git checkout -- <file>` | `cluster.fish deploy`, exit 0, 77 s, `Deployments stabilized in 26.203 seconds` | 0 | `match: ... index-CyYNIcx-.js` |

The check does catch a stale bundle (run 2), and a deploy removed the difference both ways (runs 3 and 4). Not shown: that a stale bundle is impossible in general (a deploy that fails or is skipped, a registry that serves an old tag), and the browser keeping the old HTML, which was half of the 2026-11-29 incident and which the check cannot see because it fetches with `Cache-Control: no-cache`. The cluster ends at the committed tree (run 4), and `git status` showed a clean tree after the revert. The nonprod cluster was deployed twice by this trial.

### Group 3: the gate as mise tasks

Context7 (`/jdx/mise`, docs of v2026.10.7, the closest to the installed 2026.10.3): tasks with no path between them run in parallel up to `--jobs`; a task starts only after its `depends` succeed; "a failed task stops the run, so its dependents do not start, unless you pass `--continue-on-error`".

A scratch `build/04-36/mise/mise.toml` held a task `t:gate` that `depends` on `t:ok-a` (2 s), `t:fail-b` (2 s, exit 3) and `t:ok-c` (3 s), and a `t:gate2` over `ok-a`, `fail-b` and `fail-d` (1 s, exit 4):

| Run | Exit | What it reported |
|-----|------|------------------|
| `mise run t:gate` | 3 | stopped at 2.02 s with `[t:fail-b] ERROR task failed`; `t:ok-c` (3 s) was cut short, `c-done` never printed |
| `mise run -c t:gate` | 3 | ran to 3.02 s, listed `1 task(s) failed: [t:fail-b] exited with status 3`, **and ran the body of `t:gate`** (`gate-body-ran`) although a dependency had failed |
| `mise run t:gate2` (two failing) | 4 | reported only `t:fail-d`, the first to fail; `t:fail-b`'s failure was never printed |
| `mise run -c t:gate2` | 4 | `ERROR 2 task(s) failed:` and both named, `d` and `b` |

So a default `mise run` reports the first failure only; to report every failure, as `gate.fish` does today (`step` records each failing name and ends with `gate: <mode> failed: <names>`), every call (hook, workflows, a person) must pass `-c`, and the exit status is that of one failing task, not 1. A `-c` run also runs a dependent's body after a failed dependency, harmless for an empty `gate:fast` and wrong for any task that does work.

Wall time, three real static steps of `gate.fish --fast` (`ruff check .`, `tsc --noEmit`, `eslint` of the console client; warm caches; the mise `jobs` setting reads 8 on a 4-CPU host with 8 GB, 4 GB available):

| Step | Alone |
|------|-------|
| `ruff check .` | 0.2 s |
| `tsc --noEmit` | 1.2 s |
| `eslint` | 15.0 s |

```text
mise run -j 1 s:all   15.0 s, 14.7 s   (serial)
mise run    s:all     14.1 s, 17.5 s   (default parallel)
mise run -j 3 s:all   14.6 s
```

Parallel did not beat serial here: one step is 90% of the time, so the trio measures that step. No parallel gain was measured for the whole `--fast`; the full gate's integration steps were not run in parallel (the plan names several GB at once as the reason; this host's 4 GB of available memory is the measured fact behind it).

## New tools

Nothing below was installed or downloaded: the facts were read from GitHub release metadata (`gh api`), the aqua registry file, the Gradle plugin portal's file listing and each tool's own docs, on 2026-12-09. Release dates are all more than 7 days old. "Not trialled" means the tool was not run, so coverage comes from its documentation and is a claim, not a measurement.

### Q4a: `check_workload_spec.py` (166 lines, rules W1 to W7) and kube-linter

| Fact | Value |
|------|-------|
| Artifact and version | kube-linter **v0.8.3**, `kube-linter-linux` (raw binary, 49,426,594 bytes) |
| Source | aqua registry id `stackrox/kube-linter` (a `github_release`; the v0.8.3 entry takes the raw `kube-linter-{{.OS}}` asset), upstream `github.com/stackrox/kube-linter` |
| Licence | Apache-2.0 (GitHub's licence field) |
| Release date | 2026-03-10 (v0.8.1 2025-12-19; v0.8.0 2025-12-17 has no assets and aqua marks it `no_asset`) |
| Checksum or signature | release asset digest `sha256:618d299a3e2839c8ca9d86fce0db617be0fba41f0fecbbbfb7fbf1c04299fae1` for `kube-linter-linux`; a cosign bundle `kube-linter-linux.sigstore.json` (`sha256:6aa9eafa...a652e8`) is published, and the aqua entry verifies it with the project's `kubelinter-cosign.pub` |
| Rules covered by its own docs (`docs/generated/checks.md` at v0.8.3) | W1 resources: `unset-cpu-requirements` and `unset-memory-requirements`, on by default, but their default parameters read `requirementsType: request` for CPU and `limit` for memory, so "requests and limits for both" needs a custom check config. W2 probes: `no-readiness-probe`, `no-liveness-probe` (**off by default**; whether init containers are skipped is not stated in the page read). W4 credentials: `env-var-secret`, default name regex `(?i).*secret.*` with a non-empty value, narrower than the script's `PASSWORD\|PASSWD\|SECRET\|TOKEN\|API_KEY\|...` (the regex is a parameter) |
| Rules not covered | W3 Strimzi `KafkaNodePool` and `Kafka` resources (no Kafka CR check in the page); W5 a committed `Secret` with `data` or `stringData`; W6 a PEM header in a ConfigMap value; W7 the "found no workload" exit |

A consequence the trials turned up for any option: the **already pinned** Trivy 0.76.2, which `check_trivy_config` runs over the rendered overlays, fired `KSV-0011` (CPU not limited), `KSV-0015` (CPU requests), `KSV-0016` (memory requests) and `KSV-0018` (memory not limited) on a container with no `resources`, and `KSV-01010` on the ConfigMap that held a PEM block in a `key.pem` entry (which part of that rule fired was not isolated). Over a container with full resources the four resource ids were absent. The other IDs fired were security-context ones (`KSV-0001`, `-0003`, `-0004`, `-0012`, `-0014`, `-0020`, `-0021`, `-0030`, `-0104`, `-0106`, `-0110`, `-0118`), which the repository's hardening component answers in the real overlays. Trivy gave no ID for the missing probes, the literal `DB_PASSWORD` env value or the committed `Secret`. So W1 is already enforced twice and W6 possibly so, and the script's own probe, env-credential and Secret rules are the ones nothing pinned covers. Untested: init containers, Jobs and CronJobs under Trivy, and the Strimzi resources. The scratch run was `trivy config --severity LOW,MEDIUM,HIGH,CRITICAL` over `build/04-36/wl` and `wl-good`, against `check_workload_spec.py --file` (bad: exit 1 with 6 lines for the 6 violations; good: exit 0).

Polaris and conftest-with-a-policy (the plan's other two names) were not looked up beyond conftest below: a Rego policy over the same YAML could express all of W1 to W7, at the price of re-writing the script's rules in a second language, which moves the logic and does not remove it.

### Q4b: `check_event_log_registry.py` (249 lines), only if Task 1's rules 7 to 9 matter: conftest

| Fact | Value |
|------|-------|
| Artifact and version | conftest **v0.71.1**, `conftest_0.71.1_Linux_x86_64.tar.gz` (`sha256:c3f6b2a753bd56e377a1e51a95ae3e057f926f2e9139f7d5b5dfbbaf810f7985`) |
| Source | aqua registry id `open-policy-agent/conftest` (`github_release`, asset `conftest_{{trimV .Version}}_{{.OS}}_{{.Arch}}.tar.gz`), upstream `github.com/open-policy-agent/conftest` |
| Licence | Apache 2.0 (the `LICENSE` file's text; GitHub's field reads NOASSERTION) |
| Release date | 2026-10-06 (v0.71.0 2026-09-30) |
| Checksum or signature | `checksums.txt` (`sha256:5e5d7e2c0e88b3437cb659a921e0b88e997e4e0a49d01be52a9569136f01dbf9`, sha256 list the aqua entry checks) and GitHub artifact attestations from `open-policy-agent/conftest/.github/workflows/release.yaml`; per-archive SBOMs are published |
| Rules covered by its own docs | its parsers are CODEOWNERS, CUE, CycloneDX, Dockerfile, EDN, `.env`, HCL, HOCON, ignore files, INI, Jenkins/Groovy, JSON, Jsonnet, nginx, properties, SPDX, TextProto, TOML, VCL, XML, YAML; `--combine` joins several files into one `input`. So rules 1 to 6 and 10 of the event-log script fit a Rego policy over the rendered YAML plus `contracts/event-log.json` |
| Rules not covered | rule 7 (a string in a Python dict literal: Python source is not a parser), rule 8 (a file exists), rule 9 (the no-topic exit): the three rules that yq cannot hold either |

Not trialled. One side fact: the Dockerfile parser means conftest could read `FROM` lines, the reference kind that ast-grep cannot, so a conftest policy is a possible home for that part of `check_image_digests.py`; no policy was written, so this is a reading of its parser list only.

### Q4c: `manage_schema_registry.py` (307 lines), `registry_subjects.fish` (44) and `check_schema_compat.fish` (83): a Schema Registry Gradle plugin

| Fact | Value |
|------|-------|
| Artifact and version | `com.github.imflog.kafka-schema-registry-gradle-plugin` **2.7.0** (Maven coordinates `com.github.imflog:kafka-schema-registry-gradle-plugin:2.7.0`; `…-2.7.0.jar`) |
| Source | Gradle Plugin Portal (`https://plugins.gradle.org/m2/com/github/imflog/kafka-schema-registry-gradle-plugin/2.7.0/`), upstream `github.com/ImFlog/schema-registry-plugin`; it is not on Maven Central (the `repo1.maven.org` listing returned nothing). Its README's setup adds the Confluent Maven repository (`packages.confluent.io/maven/`) to plugin resolution; `services/console-server/build.gradle.kts` declares it today for `io.confluent` only, so a plugin setup would add a second use of that repository |
| Licence | Apache-2.0 (GitHub's licence field) |
| Release date | 2026-09-11 (jar `last-modified` 2026-09-11 16:41 GMT; v2.6.0 2026-09-01) |
| Checksum or signature | the portal lists only `.md5` and `.sha1` beside each file (jar `sha1` `2b945ca4b392f1b568e059d3fee08ebe761e3d0b`); no `.asc` and no `.sha256` is listed. The repository has `gradle.lockfile` (dependency locking) and no `gradle/verification-metadata.xml`, so a pinned checksum would also mean adopting Gradle dependency verification, a mechanism this repository does not use |
| Rules covered by its README (master branch; not read at v2.7.0) | register a subject's schema file from a local path (`register`); set a subject's compatibility level (`config`); test local schemas against the registry's stored schemas (`compatibility`); `url` and basic auth settings. Idempotent re-registration is the registry's own behaviour, not the plugin's |
| Rules not covered | the subject list comes from `contracts/event-log.json` (phases 1, 3, 4, each subject's own `compatibility` or the default): the plugin takes a Groovy or Kotlin list, so the JSON would be read in the Gradle script (logic in Gradle) or the list repeated; `check-compat`'s "each subject has its own mode equal to the record, a global default fails" (no task reads a mode back); seeding an empty registry with the schema **at a git ref** (`SCHEMA_BASELINE_REF`, as `check_schema_compat.fish` does) before comparing, which the README does not mention; the port-forward and the 500 "leader unknown" retry of `registry_subjects.fish`; the throwaway compose Kafka and registry of the gate |

Not trialled. The plugin would replace the script's HTTP calls to the registry; the record reader, the mode comparison and the baseline logic would stay in a script, and the deploy's registration would start a JVM.

### Not offered in Q4

`dc-avro` (the CLI of dataclasses-avroschema's `cli` extra) was not looked up; its replacement is only the 8-line render call, so Group 2 keeps `generate_python_models.py`. ast-grep, yq, git and `uv lock --check` are already pinned (or built in) and need no approval; a Dockerfile grammar for ast-grep (a custom language) was not looked up and would be a new artifact.

## Decision table (Task 3, blocking-human checkpoint)

Status: **checkpoint resolved by the orchestrator, not by the user.** The executor stopped here with the questions below and answered none of them. The answers in the next block were then given by the orchestrator, and the block states their provenance.

### Answers recorded

**Provenance, stated plainly: these are not the user's own answers.** The user gave a standing instruction on 2026-12-09, "continue autonomously after this phase is done and continue phase 4, dont ask me for permission". Under it the orchestrator took option 1 on each question, except Q7, where it chose option 2 because the trial did not test a failed or skipped deploy or the browser holding old HTML, and the 04.1 verifier used the script. The orchestrator relayed them as `Q1 1, Q2 1, Q3 1, Q4a 1, Q4b 1, Q4c 1, Q5 1, Q6 1, Q7 2, Q9 1, Q10 1`. They are revisable by the user before plans 04-25 to 04-35 act on them. Q8 was not asked.

| Question | Answer | Chosen option's text |
|----------|--------|----------------------|
| Q1 Cluster verbs | 1 | **Keep `deploy`, `run`, `open`, `close`**: the mise descriptions say "tunnel"; nothing is renamed |
| Q2 `test_clean_schema_fields.py` | 1 | **Move it into refinement-processor's unit tests**: it pins the Clean schema the processor writes |
| Q3 `check_python_pins.py` | 1 | **Keep the script as it is**: the only check that holds every `==` pin, the Python floor against ruff's `target-version`, PEP 723 blocks and the no-lock case |
| Q4a `check_workload_spec.py` | 1 | **Keep the script**: its header will name kube-linter, Trivy and conftest as considered |
| Q4b `check_event_log_registry.py` | 1 | **Keep the script**: a replacement leaves three rules for another mechanism and adds a second language |
| Q4c schema registry scripts | 1 | **Keep the scripts**: their header names the plugin considered |
| Q5 The gate | 1 | **One mise task per gate mode, each calling `gate.fish`** |
| Q6 ast-grep rule tests | 1 | **Keep them**, run by `ast-grep test` inside the `sql-strings` step |
| Q7 `check_console_assets.fish` | 2 | **Keep it and give it a mise task** (`nonprod:console-assets`), for the case of a deploy that did not run |
| Q8 | not asked | plan 04-24 marked none of its one-offs "ask" |
| Q9 The pre-commit hook | 1 | **Leave the hook unchanged**: it keeps running `fish scripts/checks/gate.fish --fast` |
| Q10 The Skaffold task | 1 | **`nonprod:deploy` is the Skaffold task** |

**No tool is approved.** Q4a, Q4b and Q4c are all option 1, so kube-linter 0.8.3, conftest 0.71.1 and the Schema Registry Gradle plugin 2.7.0 stay uninstalled and unpinned. There is also no named per-tool, per-version approval from the user's own reply, which plans 04-27 and 04-28 require for a pin; both therefore take their "not approved" branch (header notes only). Q7 option 2 departs from this table's recommendation (option 1, delete); the reason is the orchestrator's, quoted above, and the table's own evidence (no failed or skipped deploy tried, browser-held HTML not visible to the script) is consistent with it.

What each downstream plan now does or skips, read from the plan files:

- **04-25** (check tests and one-offs): Q2 1 moves `test_clean_schema_fields.py` into `services/refinement-processor/src/refinement_processor/tests/` (and must show it failing on a renamed field of a scratch schema), then `scripts/checks/tests/` goes whole; Q6 1 leaves the five ast-grep rule tests, `testConfigs` and `ast-grep test` in the `sql-strings` step untouched; no one-off is deleted (04-24 kept all four and Q8 was not asked).
- **04-26** (pinned-tool swaps): swaps `check_test_mode.py` for the yq expression of Group 1 and deletes the script; keeps `check_python_pins.py` whole (Q3 1), with a header note naming `uv lock --check` as tried; leaves `check_image_digests.py` whole, since ast-grep cannot hold the Dockerfile `FROM` or the `_IMAGES` block scalars and a split check is two places to read; leaves `check_event_log_registry.py` to 04-27 (rules 7 to 9 are not yq-expressible); keeps `generate_python_models.py` (the locked library has no command line) with a header note; keeps `check_console_assets.fish` (Q7 2), so `PERFORMANCE.md` line 389 is not rewritten; `repo_tree.py` is the one row the trial supports swapping (see open points).
- **04-27 and 04-28** (new tools): no pin, no `mise.toml` change, no Gradle change; each writes only the header notes on `check_workload_spec.py`, `check_event_log_registry.py`, `manage_schema_registry.py`, `registry_subjects.fish` and `check_schema_compat.fish`, naming what was tried.
- **04-29 and 04-30 to 04-34**: nothing in these answers changes them.
- **04-35** (front door): Q5 1 makes one mise task per gate mode, each calling `gate.fish`, so its "stop first" branch for Q5 option 2 does not apply; Q9 1 leaves `.githooks/pre-commit` as is; Q1 1 keeps the four cluster verbs; Q10 1 adds no services-only subcommand; Q7 2 makes it create `nonprod:console-assets`.

### The questions as put to the executor's checkpoint

The block below is the table the executor stopped with, kept as the record of what each answer was an answer to.

Q8 is not asked: plan 04-24 marked none of its four one-offs "ask". The thinnest keep is `scripts/feed/capture_hfp_at.fish` (04-24 says so itself); it stays unless the user says otherwise.

### Q1 Cluster verbs

Evidence: `cluster.fish` prints `deploy | run -- <command> | open | close`; Constitution Section 6: "Nonprod is never paused: there is no command that stops it", so the pause and unpause the todo asked for no longer exist, and `open`/`close` act on the tunnel only.

1. **Keep `deploy`, `run`, `open`, `close`**: the mise descriptions say "tunnel"; nothing is renamed (recommended).
2. **Rename `open` and `close`** to names the user gives: plan 04-35 repoints every caller and doc.

### Q2 `scripts/checks/tests/test_clean_schema_fields.py`

Evidence: the file (34 lines) reads `schemas/VehiclePosition.avsc` and `schemas/CleanVehiclePosition.avsc` and asserts the Clean fields start with the raw fields in order by name, type and default, and add exactly one field, `rule_version`, an int with no default. It tests two schema files, no check script.

1. **Move it into refinement-processor's unit tests**: it pins the Clean schema the processor writes (recommended).
2. **Delete it** with the check tests.
3. **Replace it with a gate step**: one `yq` comparison of the two schema files (the prefix comparison is a yq expression of the kind in Group 1; the "exactly one added field" rule too).

### Q3 `check_python_pins.py`

Trial: of six violating inputs, `uv lock --check` failed two (a `>=` pin and a drifted `requires-python`), and only while the lock had not been regenerated; after `uv lock` it passed both, and it passed the PEP 723 block with `requests>=2.0` and the pyproject with no `uv.lock` beside it. The script failed all six. Six scripts carry a PEP 723 block today. Whether `name==version` in a manifest is still wanted is the user's policy; if it is, nothing else enforces it.

1. **Keep the script as it is**: the only check that holds every `==` pin, the Python floor against ruff's `target-version`, PEP 723 blocks and the no-lock case (recommended).
2. **Trim it to what `uv lock --check` misses**: drops the pyproject dependency scan and the no-lock rule and keeps the pin regex, the PEP 723 parser and the floor mirror, which is most of the script; a `>=` in a pyproject then passes once the lock is regenerated.
3. **Delete the script and its step**, relying on `uv lock --check`: the floor mirror, the PEP 723 pins and every `>=` the lock satisfies go unchecked.

### Q4 New tools (one sub-question each; no answer, `recommended` and "use my best judgment" all mean option 1)

Facts for each are in "New tools" above. Common to all three: nothing was installed or run; coverage is from the tool's docs.

**Q4a `check_workload_spec.py`**: kube-linter v0.8.3 (2026-03-10, Apache-2.0, sha256 `618d299a...299fae1`, cosign bundle published) covers cpu/memory requirements (default parameters do not require both requests and limits for each), probes (off by default) and `env-var-secret` (name regex `.*secret.*`), and does not cover the Strimzi resources, a committed `Secret`, a PEM header, or the empty-input exit. The pinned Trivy already reports the four cpu/memory request and limit IDs (`KSV-0011`, `-0015`, `-0016`, `-0018`) in the gate.

1. **Keep the script**: its header will name kube-linter, Trivy and conftest as considered; kube-linter leaves 4 of its 7 rules uncovered, so the script would stay either way (default; recommended).
2. **Approve kube-linter 0.8.3**: plan 04-27 or 04-28 pins exactly that; the script then loses the resource, probe and env rules only after a trial with a custom check config, and keeps Strimzi, Secret and PEM.

**Q4b `check_event_log_registry.py`**: conftest v0.71.1 (2026-10-06, Apache 2.0, `checksums.txt` sha256 and GitHub attestations) would hold rules 1 to 6 and 10 in Rego, not rules 7 to 9 (Python source, file existence, the empty-input exit); yq alone (pinned) holds the same seven.

1. **Keep the script**: a replacement leaves three rules for another mechanism and adds a second language (default; recommended).
2. **Approve conftest 0.71.1**: plan 04-27 or 04-28 pins exactly that; a policy replaces rules 1 to 6 and 10 and the script keeps 7 to 9.

**Q4c `manage_schema_registry.py` with `registry_subjects.fish` and `check_schema_compat.fish`**: the Gradle plugin `com.github.imflog.kafka-schema-registry-gradle-plugin` 2.7.0 (2026-09-11, Apache-2.0, plugin portal, only `.md5` and `.sha1` published, no signature) registers schemas, sets compatibility levels and tests compatibility against the registry; it has no baseline-at-a-git-ref, no read-back of a subject's mode, no record-file input, and would add a second use of the Confluent repository and a checksum mechanism (Gradle dependency verification) this repository does not use.

1. **Keep the scripts**: their header names the plugin considered (default; recommended).
2. **Approve the Gradle plugin 2.7.0**: plan 04-27 or 04-28 pins exactly that and the Gradle build gains a plugin; the baseline-ref seeding, the mode comparison and the port-forward retry stay in a script.

### Q5 The gate

Trial: a default `mise run` stopped at the first failure (exit 3, the 3 s sibling killed); with two failing dependencies it named only the first; `-c` named both but ran the dependent's body after a failed dependency. `gate.fish` runs every step and names every failure. Three real static steps took 14.1 to 17.5 s in parallel and 14.7 to 15.0 s serial (eslint is 15 s of the 16.4 s sum), so no parallel gain was measured. The host has 4 CPUs and 8 GB, 4 GB available.

1. **One mise task per gate mode, each calling `gate.fish`**: the todo's item 1 keeps logic in scripts, CI keeps one command, a run still reports every failure, and parallel integration tests would exceed this host's memory (recommended).
2. **The gate's steps as mise tasks** with `gate:fast` and `gate:full` depending on them: this rewrites `gate.fish`, both workflows and Constitution Section 5 and needs its own plan, every caller would need `-c` to report every failure, and nothing measured here shows a speed gain; choosing it ends this batch at 04-35, which stops before its first task and returns to the user, who inserts that plan.

### Q6 The ast-grep rule tests (`scripts/checks/ast-grep/rule-tests/`, five files)

No trial was run on this: whether they catch a rule that stopped matching was not measured here.

1. **Keep them**, run by `ast-grep test` inside the `sql-strings` step: they catch a rule that stopped matching, which no other step does (recommended). The Group 1 ast-grep trial found two rules that matched wrongly until a `stopBy: end` was added, which is the kind of error a rule test pins.
2. **Delete them** with item 5.

### Q7 `check_console_assets.fish`

Trial (four runs against nonprod): exit 0 on an unchanged tree; exit 1 after a bundle-changing edit with no deploy; exit 0 after `cluster.fish deploy` of that edit; exit 0 after reverting and deploying again. The deploy tags each image by a hash of its inputs and `skaffold run` waits for the rollout, and no run left a stale bundle after a deploy. Not shown: a failed or skipped deploy, and the browser keeping the old HTML (the script cannot see that either).

1. **Delete it** (the deploy makes a stale bundle impossible in every case tried; the script's header dates the incident it was written for to 2026-11-29, before the Skaffold deploy, which `mise.toml` records as approved 2026-12-08) (recommended).
2. **Keep it and give it a mise task** (`nonprod:console-assets`), for the case of a deploy that did not run.

### Q9 The pre-commit hook

1. **Leave the hook unchanged**: it keeps running `fish scripts/checks/gate.fish --fast`, so a commit from an editor or GUI without mise activated runs exactly as today (recommended).
2. **The hook runs `mise run gate:fast` when mise is on PATH**, and the current command when it is not, so no commit is blocked by a missing mise (this needs Q5 option 2's `gate:fast` task, or a Q5 option 1 task of the same name).

### Q10 The Skaffold task

Evidence: `nonprod:deploy` runs the whole `cluster.fish deploy`, whose services stage is `skaffold run`. Stage times: plan 04-24's no-change deploy was 56 s with a 19 s services stage; this plan's deploy of a changed console client was 99 s with a 65 s services stage (34 s outside it). A services-only command would save the other stages: about 37 s on a no-change tree, about 34 s on a changed one.

1. **`nonprod:deploy` is the Skaffold task**: `skaffold.yaml` is to run only inside the deploy, which sets its Docker host, context and run-id label and waits for the warm-up (recommended).
2. **Also add a services-only deploy**: plan 04-35 adds a `cluster.fish` subcommand that runs the services stage and the warm-up check, with its task, saving about 34 to 37 s per deploy; the preceding stages (operators, platform, schema subjects) would not run, so a change outside the services would not be deployed by it.

### Reply format

The executor asked for `recommended` (every Q at option 1, Q4 as keep), or one answer per question such as `Q1 1, Q2 1, Q3 1, Q4a 1, Q4b 1, Q4c 1, Q5 1, Q6 1, Q7 1, Q9 1, Q10 1`. The answers received are recorded above, with their provenance.

## Deviations from Plan

None to the plan's tasks, with three additions made inside the trials' scope:

- **Added trial (Trivy for Q4a).** The plan lists kube-linter, Polaris or conftest as the replacement for `check_workload_spec.py`; the already pinned Trivy was also run over one violating and one clean manifest, since it is in the gate and the plan allows trials of pinned tools. It changed Q4a's evidence, not its options.
- **The cluster was touched.** The Group 2 run of `check_console_assets.fish` needed a bundle that differs from the cluster's, so `services/console-client/src/app/main.tsx` got one `console.info(...)` line (never committed), was deployed to nonprod, reverted with `git checkout -- <that file>` and deployed again. nonprod ended on the committed tree (the check printed `match` after the second deploy) and `git status` was clean.
- **A scratch run of `uv lock` regenerated a scratch lock** in `build/04-36/uv/` (offline), never the repository's `uv.lock`; the folder was deleted with `trash-put` (`test -d build/04-36` exits 1).

## Known Stubs

None.

## Threat Flags

None. No tool or package was installed or pinned (T-04-36, T-04-SC): the new-tool facts came from registry and release metadata; the only fetch of artifact content was the docs pages of kube-linter and conftest and the plugin's README. The one `uv run --with` call used the two packages the lock already holds (`dataclasses-avroschema==0.71.3`, `fastavro==1.13.1`) in an ephemeral environment.

## Not checked

- Group 1: a tracked file deleted from the working tree under the `git ls-files` replacement; a mixed-case `Test_Environment` under the yq expression; the yq expression's output when a manifest holds a `kind: List`.
- No new tool was run: kube-linter, conftest, the Gradle plugin and `dc-avro` coverage is from docs (kube-linter's checks page at v0.8.3; conftest's docs and README at the default branch; the plugin's README at the default branch, not v2.7.0).
- Rule-by-rule coverage for the event-log script (the 10-row table) is a reading, not a run.
- The mise trial used 2026.10.3 against docs of 2026.10.7; `mise` 2026.12.5 is available. A `-c` run that executes a dependent's body was seen only with an echo body.
- The timing of the three static steps measures one step (eslint); nothing was measured for `gate.fish --fast` as a whole or for the integration tests in parallel.
- The Q6 claim that the rule tests catch a stopped rule was not tested.

## Open points

- **The answers are the orchestrator's, not the user's.** They stand until the user revises them; plans 04-25 to 04-35 act on them as recorded. No tool approval from the user exists: if the user wants a tool, a reply naming option 2 with the tool and version is still needed, and 04-27 or 04-28 must be re-run.
- **`repo_tree.py` swap.** The trial supports replacing it with `git ls-files --cached --others --exclude-standard` and six excludes, but its two callers (`check_python_pins.py`, `check_image_digests.py`) both stay under these answers, so the swap trades a 16-line module for a subprocess call in each. Whether 04-26 does it is left to that plan's judgement.
- **Q7 2 reverses the trial's lean.** The script is kept; its task name `nonprod:console-assets` comes from 04-24's inventory.
- **04-24's open points still stand**: the four kept one-offs have no mise task, `build:images` is outside the name scheme, and `server:*` tasks need a host argument.
- **Not tested**: failed or skipped deploys and browser-held HTML for Q7; the Q6 rule tests; the not-checked list above.

## Self-Check: PASSED

- FOUND: commits `dc5ceff`, `a3e8fa4`, `59134a1` (ancestors of HEAD); `build/04-36` absent (`test -d` exits 1); at the checkpoint `git status --porcelain` listed only files under `.planning/`.
- Plan verifications: `grep -c "exit"` of this SUMMARY is above 0, `grep -c "^## New tools"` prints 1; every candidate of the three groups has a row with its command and exit status, except `check_event_log_registry.py`, which the plan asks for as a reading (its rows carry no command).
- No tool or package was installed or pinned; no script was deleted or swapped.
