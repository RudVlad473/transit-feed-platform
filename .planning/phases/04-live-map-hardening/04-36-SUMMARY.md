---
phase: 04-live-map-hardening
plan: 36
subsystem: tooling
tags: [mise, scripts, trials, decision]
status: awaiting-decision
requires:
  - phase: 04-live-map-hardening (plan 24)
    provides: "the inventory and the one-off verdicts"
provides:
  - "trials of the pinned-tool candidates of the todo's replacement list"
  - "facts for each new-tool candidate (not installed)"
  - "the decision table Q1 to Q10 for plans 04-25 to 04-29 and 04-35"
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

<!-- gsd:write-continue -->
