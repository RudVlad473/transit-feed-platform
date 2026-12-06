---
phase: 03-refinement-processor-live-path
plan: 05
subsystem: infra
tags: [python, hexagonal, import-linter, mypy, ast-grep, ruff, gate]
requires:
  - phase: 03-refinement-processor-live-path
    provides: plan 03-02 (processor package) and plan 03-03 (Constitution layout statements)
provides:
  - hfp-feed-ingest in domain, application and adapters with unchanged behaviour (D-14)
  - four import-linter contracts and strict-expression mypy overrides on the new paths
  - ast-grep rules and the gate step sql-strings: no SQL in a Python string, no stream or table I/O in the processor core (D-16)
affects: [03-06, 03-07, refinement-processor]
status: complete
plan_head_before: 215149114cd1e900343270a0d113655179ac1f7a
plan_head_after: edae982f7436952451c1497690d78d3235a178af
actuals:
  tokens: 15600
  tasks: 3
  commits: 3
tech-stack:
  added: [ast-grep 0.45.3 (mise, aqua backend)]
  patterns:
    - "use case in application/, shared types as one domain module per concept, adapters one module per system"
    - "a rule that cannot match is caught by a rule test plus a gate step that fails on zero files"
key-files:
  created:
    - services/hfp-feed-ingest/src/hfp_feed_ingest/domain/event_type.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/domain/mode.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/domain/parse_failure.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/application/ports.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/application/ingest_message.py
    - sgconfig.yml
    - scripts/checks/ast-grep/rules/ (four rules) and scripts/checks/ast-grep/rule-tests/ (four test files)
  modified:
    - services/hfp-feed-ingest/pyproject.toml
    - services/hfp-feed-ingest/README.md
    - services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_package_layout.py
    - docs/engineering-practices/CONSTITUTION.md
    - docs/stack/CONVENTIONS.md
    - mise.toml
    - pyproject.toml
    - scripts/checks/gate.fish
key-decisions:
  - "A fourth import-linter contract keeps health, log and settings off the adapters: they are exhaustive_ignores of the layers contract, so the old 'only the entry point imports adapters' guarantee would otherwise have been dropped."
  - "The bare imported call expr(...) is left to ruff TID251, not to no-sql-entry-point, which matches attribute calls only; the rule test lists functions.expr(...) instead."
patterns-established:
  - "Python hexagonal layers: __main__, adapters, application, domain, with settings, log, health, generated and tests in exhaustive_ignores"
requirements-completed: [CLEAN-01]
duration: "about 1 h (start time not recorded)"
completed: 2026-12-06
---

# Phase 3 Plan 05: Python half of the refactor wave Summary

hfp-feed-ingest now follows the hexagonal layout (domain, application, adapters) on unchanged behaviour, and the gate refuses SQL strings in any Python file and stream or table I/O in the processor's domain and application.

## Accomplishments

- **Task 1, the move (commit 9499edc).** `pipeline/` became `application/` (use case `ingest_message`, `accept`, `normalize`, `record`, `ports.py` holding `Clock` and `Send`, `parsing/`). `models.py` was split into `domain/event_type.py`, `domain/mode.py` and `domain/parse_failure.py` (FailureReason and ParseFailure). `LogEvent` moved into `log.py`, `DropReason` into `adapters/event_log.py`. `MqttFeed` became `MqttFeedConsumer`. Tests moved with their modules; `test_pipeline.py` became `application/tests/test_ingest_message.py`. README layout and differences sections, the CONVENTIONS parsing path and the Constitution Section 2 example path were repointed.
- **Task 2, contracts (commit ca82eea).** `layers` (exhaustive, with `exhaustive_ignores`), `independence` over the three adapter modules, `forbidden` for paho and confluent_kafka from application and domain, plus the fourth contract above. The strict-expression override now names `application.parsing.*`, `domain.*` and `settings`. `test_package_layout.py` walks every folder of the package.
- **Task 3, the SQL ban (commit edae982).** `ast-grep = "0.45.3"` in mise.toml (`mise install ast-grep` installed it from the aqua backend); `sgconfig.yml` with the limits in a comment; rules `no-sql-entry-point`, `no-sql-condition-string`, `no-sql-text`, `no-stream-io-in-core` with rule tests; ruff `TID251` bans `pyspark.sql.functions.expr` and `call_function`; gate step `sql-strings` in the fast mode (returns 2 when `git ls-files` finds no Python file, runs `ast-grep test --skip-snapshot-tests`, then `ast-grep scan`). The Constitution Section 3 Command block and gate paragraph name the step.

## Verification (what was run and read)

| Check | Result |
| --- | --- |
| Unit suite before the move (`pytest -q`) | 254 passed, 5 deselected |
| Unit suite after the move | 254 passed, 5 deselected (same count) |
| `pytest -m integration` after the move | 5 passed (real Mosquitto, Kafka, Schema Registry) |
| `docker build -f services/hfp-feed-ingest/Dockerfile -t hfp-feed-ingest:dev .` | built (`behaviour-kept` printed) |
| `lint-imports` | 4 kept, 0 broken |
| `mypy src/hfp_feed_ingest` | no issues in 45 files |
| `ast-grep test --skip-snapshot-tests` | 4 rules, 38 cases, all pass |
| `ast-grep scan`, `ruff check .`, `ruff format --check .` | clean |
| `rg "hfp_feed_ingest\.(pipeline\|models)"` over `services/hfp-feed-ingest` and `scripts` | 0 hits; `rg "hfp_feed_ingest/pipeline"` in the Constitution: 0 hits |
| `gate.fish --fast` (before the three commits; the pre-commit hook ran it again for each) | 30 PASS lines, `gate: fast passed`, including `PASS sql-strings` |
| `grep -c sql-strings scripts/checks/gate.fish` | 1 |

The integration count before the move was not run; the unit counts are the comparison the plan asks for.

## Planted violations, each seen to fail (clean tree: 4 kept, 0 broken; mypy clean)

lint-imports, one contract at a time (lines as the tool printed them):

- adapter import in application: `hexagonal layers BROKEN`, `the core imports no transport library BROKEN` (the adapter pulls confluent_kafka in), `hfp_feed_ingest.application.record -> hfp_feed_ingest.adapters.event_log`
- adapter imports adapter: `adapters are independent BROKEN`, `hfp_feed_ingest.adapters.mqtt_feed -> hfp_feed_ingest.adapters.event_log`
- transport import in domain: `the core imports no transport library BROKEN`, `hfp_feed_ingest.domain.mode -> paho (l.12)`; the same with `confluent_kafka` in application: `hfp_feed_ingest.application.record -> confluent_kafka (l.19)`
- unplaced module: `hexagonal layers BROKEN`, `The following modules are not listed as layers: - hfp_feed_ingest.planted_probe`
- leaf imports adapter: `the leaf modules import no adapter BROKEN`, `hfp_feed_ingest.health -> hfp_feed_ingest.adapters.event_log (l.84)`

mypy, the expression `__import__("json").loads("1")` appended to one module of each override pattern:

- `application/parsing/topic.py:82: error: Expression has type "Any"  [misc]`
- `application/parsing/feed_payload.py:91: error: Expression has type "Any"  [misc]`
- `domain/mode.py:12: error: Expression has type "Any"  [misc]`
- `domain/parse_failure.py:21: error: Expression has type "Any"  [misc]`
- `settings.py:54: error: Expression has type "Any"  [misc]`
- control, the same line in `application/record.py` (outside every override): `Success: no issues found`

Layout test: a folder `domain/planted_dir/` with a module and no `__init__.py`: `AssertionError: assert ['domain/planted_dir'] == []`.

ast-grep and ruff:

- `scripts/checks/planted_sql_probe.py` holding `QUERY = "SELECT a FROM t"`: `error[no-sql-text]`, exit 1, `planted-sql-caught` printed
- a probe with `spark.sql("x")` and `df.filter("a > 1")`: `error[no-sql-entry-point]` and `error[no-sql-condition-string]`
- `from pyspark.sql.functions import expr`: `TID251 pyspark.sql.functions.expr is banned`
- `no-stream-io-in-core` with `spark.readStream.format("kafka")` planted in `services/refinement-processor/src/refinement_processor/{domain,application,adapters}/`: reported in domain and application, not in adapters; exit 1
- the gate function with `git` shadowed to list nothing: `check_sql_strings: no Python file found, so nothing was checked`, status 2; with the real `git`, status 0

Every planted file was removed afterwards (`git status` shows none).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical functionality] Fourth import-linter contract for the leaf modules**
- **Found during:** Task 2
- **Issue:** The plan lists three contracts. The old contract "only the entry point imports adapters" also kept `health`, `log` and `settings` off the adapters; with those three in `exhaustive_ignores` of the layers contract, nothing would have checked them.
- **Fix:** a `forbidden` contract from `health`, `log` and `settings` to `hfp_feed_ingest.adapters`, seen failing on a planted import in `health.py`. The README lists four contracts.
- **Files modified:** `services/hfp-feed-ingest/pyproject.toml`, `services/hfp-feed-ingest/README.md`
- **Commit:** ca82eea

**2. [Rule 1 - Bug in the plan's rule test] The bare imported call is not an attribute call**
- **Found during:** Task 3
- **Issue:** the first draft of the `no-sql-entry-point` test listed `expr("a + 1")` (imported by name) as invalid; the rule, as the research probe wrote it, matches attribute calls only, and ruff `TID251` owns the imported name.
- **Fix:** the invalid case is `functions.expr("a + 1")`; the bare call stays with `TID251`, which was run and fires.
- **Commit:** edae982

### Other notes

- **Commits 9499edc and ca82eea are not each green on their own.** The move (task 1) leaves the old contract names and the layout test pointing at `pipeline`, which task 2 repoints. The pre-commit hook and every check above ran on the working tree holding both. Reverting only 9499edc would not be a coherent state.
- **README "Differences" rewritten.** The plan names the layout section; the differences section described the pipeline preset and the old `models.py`, so it was rewritten for the web-backend-python preset (the service is a consumer, not an HTTP service; that is stated there).
- **`mise install ast-grep`** was run (approved pin). A pnpm-global `ast-grep` 0.45.3 also sits earlier on this machine's PATH; both are the same version.

**Total deviations:** 2 auto-fixed (1 Rule 2, 1 Rule 1). **Impact:** none on the plan's goals.

## Deferred / open (for the phase close, not fixed here)

- `docs/rushmore/entity-router-polyglot.md` still has three rows naming `pipeline/<verb>.py`, `pipeline/pipeline.py`, `pipeline/parsing/` and the port rows "in the module of the stage that uses it". CLAUDE.md schedules `rushmore update` before shipping a phase that changed the layout; the plan did not list this file. The Constitution's own table rows were already correct (plan 03).
- No `review-tests`, `rushmore review` or `review-comments` run: the plan assigns them to the phase verification step.
- The planned `ast-grep` limits (condition in a variable, DDL type strings, `getattr`, concatenation) are in `sgconfig.yml`.

## Known Stubs

None.

## Threat Flags

None. The ingest's parsing moved package without a change; T-03-12 (each mypy override seen failing), T-03-13 (planted violations, gate step fails on zero files) and T-03-SC (exact pin, approved at plan 01) are mitigated as listed above.

## Self-Check: PASSED

- Created files exist: `domain/event_type.py`, `domain/mode.py`, `domain/parse_failure.py`, `application/ports.py`, `application/ingest_message.py`, `sgconfig.yml`, the four rules and four rule tests.
- Commits 9499edc, ca82eea and edae982 are ancestors of HEAD.
