---
phase: quick-261202-sof
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - services/hfp-feed-ingest/src/hfp_feed_ingest/__init__.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/__main__.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/accept.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/health.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/ingest.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/log.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/models.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/normalize.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/record.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/settings.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/__init__.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/event_log.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/health_server.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/mqtt_feed.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/tests/__init__.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/tests/test_event_log.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/generated/__init__.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/generated/events.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/parsing/__init__.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/parsing/feed_payload.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/parsing/topic.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/parsing/tests/__init__.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/parsing/tests/test_feed_payload.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/parsing/tests/test_topic.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/tests/__init__.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/tests/fixtures/hsl_doc_vp_0055_01216.json
  - services/hfp-feed-ingest/src/hfp_feed_ingest/tests/hsl_example.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_accept.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_health.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_ingest.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_log.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_normalize.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_record.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_settings.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_tracer_one_report.py
  - services/hfp-feed-ingest/README.md
  - services/hfp-feed-ingest/pyproject.toml
  - services/hfp-feed-ingest/Dockerfile
  - services/hfp-feed-ingest/test-map.json
  - .dockerignore
  - pyproject.toml
  - scripts/checks/gate.fish
  - scripts/checks/check_test_map.py
  - scripts/checks/tests/test_check_test_map.py
  - scripts/checks/check_event_log_registry.py
  - scripts/checks/check_schema_regen.fish
  - scripts/generate/generate_python_models.py
  - tests/e2e/src/test/java/dev/transitfeed/e2e/HslExample.java
  - deploy/base/hfp-feed-ingest/kustomization.yaml
  - docs/engineering-practices/CONSTITUTION.md
  - docs/rushmore/entity-router-polyglot.md
  - docs/spikes/C-019-partitions-and-retention.md
files_deleted:
  - services/hfp-feed-ingest/hfp_feed_ingest/__init__.py
  - services/hfp-feed-ingest/hfp_feed_ingest/__main__.py
  - services/hfp-feed-ingest/hfp_feed_ingest/accept.py
  - services/hfp-feed-ingest/hfp_feed_ingest/health.py
  - services/hfp-feed-ingest/hfp_feed_ingest/log.py
  - services/hfp-feed-ingest/hfp_feed_ingest/normalize.py
  - services/hfp-feed-ingest/hfp_feed_ingest/record.py
  - services/hfp-feed-ingest/hfp_feed_ingest/settings.py
  - services/hfp-feed-ingest/hfp_feed_ingest/generated/__init__.py
  - services/hfp-feed-ingest/hfp_feed_ingest/generated/events.py
  - services/hfp-feed-ingest/hfp_feed_ingest/parsing/__init__.py
  - services/hfp-feed-ingest/hfp_feed_ingest/parsing/feed_payload.py
  - services/hfp-feed-ingest/hfp_feed_ingest/parsing/topic.py
  - services/hfp-feed-ingest/hfp_feed_ingest/parsing/tests/__init__.py
  - services/hfp-feed-ingest/hfp_feed_ingest/parsing/tests/test_feed_payload.py
  - services/hfp-feed-ingest/hfp_feed_ingest/parsing/tests/test_topic.py
  - services/hfp-feed-ingest/hfp_feed_ingest/tests/__init__.py
  - services/hfp-feed-ingest/hfp_feed_ingest/tests/fixtures/hsl_doc_vp_0055_01216.json
  - services/hfp-feed-ingest/hfp_feed_ingest/tests/hsl_example.py
  - services/hfp-feed-ingest/hfp_feed_ingest/tests/test_accept.py
  - services/hfp-feed-ingest/hfp_feed_ingest/tests/test_health.py
  - services/hfp-feed-ingest/hfp_feed_ingest/tests/test_log.py
  - services/hfp-feed-ingest/hfp_feed_ingest/tests/test_normalize.py
  - services/hfp-feed-ingest/hfp_feed_ingest/tests/test_record.py
  - services/hfp-feed-ingest/hfp_feed_ingest/tests/test_settings.py
  - services/hfp-feed-ingest/hfp_feed_ingest/tests/test_tracer_one_report.py
autonomous: true
requirements: []

must_haves:
  truths:
    - "The ingest package lives under services/hfp-feed-ingest/src/ and every build, gate, generator and test reader uses that path"
    - "Only adapters/ imports the MQTT, Kafka and HTTP server libraries, and only __main__ imports adapters/"
    - "A feed message still becomes the same keyed Avro record, the same JSON log lines and the same health answers"
    - "SIGTERM still disconnects from the feed, flushes the producer and ends the process"
    - "The runtime image holds no tests and no fixtures"
    - "The service README names every departure from the layout reference with its reason"
  artifacts:
    - path: services/hfp-feed-ingest/src/hfp_feed_ingest/models.py
    - path: services/hfp-feed-ingest/src/hfp_feed_ingest/ingest.py
    - path: services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/event_log.py
    - path: services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/mqtt_feed.py
    - path: services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/health_server.py
    - path: services/hfp-feed-ingest/README.md
  key_links:
    - from: services/hfp-feed-ingest/src/hfp_feed_ingest/__main__.py
      to: services/hfp-feed-ingest/src/hfp_feed_ingest/ingest.py
      via: "MqttFeed on_message calls ingest_message with EventLogProducer.send"
    - from: scripts/checks/check_event_log_registry.py
      to: services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/event_log.py
      via: "--ingest-record default, which holds the partitioner literal"
    - from: scripts/checks/check_test_map.py
      to: services/hfp-feed-ingest/test-map.json
      via: "PYTHON_SERVICES package path src/hfp_feed_ingest"
---

<objective>
Refactor `services/hfp-feed-ingest` to the shape of the Python layout reference
(`/home/andre/dev/custom-ai-skills/docs/reference/python-project-layout/README.md`), applying
the rules that fit this project and leaving out the rest, as the user asked.

Behaviour does not change: same Kafka key, record and producer settings, same log lines, same
health answers, same environment variables, same image command.

Purpose: one place per outside system, one home per kind of thing, and a package a test cannot
import by accident from the project root.
Output: `src/` layout, `adapters/`, `models.py`, `ingest.py`, a service README.

This is a replacement of a layout: no shim, re-export or second path is left at an old location.
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@docs/engineering-practices/CONSTITUTION.md
@docs/engineering-practices/ENGINEERING_PREFERENCES.md
@/home/andre/dev/custom-ai-skills/docs/reference/python-project-layout/README.md
@services/hfp-feed-ingest/pyproject.toml
@services/hfp-feed-ingest/hfp_feed_ingest/__main__.py
@services/hfp-feed-ingest/hfp_feed_ingest/record.py
@services/hfp-feed-ingest/hfp_feed_ingest/health.py
@services/hfp-feed-ingest/hfp_feed_ingest/settings.py
@services/hfp-feed-ingest/hfp_feed_ingest/parsing/__init__.py
@services/hfp-feed-ingest/hfp_feed_ingest/parsing/topic.py
@services/hfp-feed-ingest/hfp_feed_ingest/tests/test_record.py

The paths above are the ones before Task 1 moves the package.

Guards of the behaviour that exist today (measured at 909174b):
- `uv --directory services/hfp-feed-ingest run pytest`: 206 passed
- `uv --directory services/hfp-feed-ingest run mypy hfp_feed_ingest`: clean, 25 files
- `uv run python scripts/checks/check_test_map.py`: "checked 23 modules"
- `uv run pytest scripts/checks/tests`: 270 passed
- `kustomize build deploy/overlays/local | uv run python scripts/checks/check_event_log_registry.py`: holds the partitioner literal
- `fish scripts/checks/check_schema_regen.fish`: holds the generated models
- `fish scripts/cluster/build_images.fish` then `./gradlew :tests:e2e:test --rerun`: the only automated cover of `__main__` (MQTT in, Kafka and console out, `/healthz/ready`). `--rerun` is required, since a rebuilt image is not a Gradle input.
- Nothing automated covers SIGTERM and the final flush (Task 2 checks it once by hand).
- `core.hooksPath` is unset in this checkout, so a commit runs no gate by itself.
</context>

<reference_rules>
Every rule of the reference. "Holds" means the service already complies.

| # | Rule | Verdict | What happens, or why not |
|---|------|---------|--------------------------|
| R1 | Project README: what it is, how to run, how to test | Apply | New `services/hfp-feed-ingest/README.md` (Task 3) |
| R2 | Optional project `CONTEXT.md` | Skip | The root `CONTEXT.md` is the glossary of all services; a second one would fork the terms (X-01) |
| R3 | `pyproject.toml` with name, Python version, exact pins, dev group | Holds | No change |
| R4 | Importable code under `src/<package>/` | Apply | Task 1 |
| R5 | `__main__.py` as the entry point | Holds | No change |
| R6 | `adapters/` for outside systems; feature code never imports the vendor library | Apply | `mqtt_feed`, `event_log`, `health_server` (Task 2). `log.py` stays at the package root: standard output is none of the named outside systems, and an adapter calls it |
| R7 | Group by what the code does; no `models/`, `utils/`, `helpers/` folders | Holds | No change |
| R8 | One folder per feature | Skip beyond `parsing/` | The service has one capability, each stage is one module, and the Constitution names stages as verb functions. The reference itself says not to create folders in advance |
| R9 | A feature's own `models.py` | Skip | No type is used by one feature only |
| R10 | Dependencies point one way; leaves import nothing from the project | Apply, with one relaxation | Leaves are `models`, `settings`, `log`; every module may import a leaf, adapters included. Only `__main__` imports `adapters/` |
| R11 | `import-linter` contract, pinned in the root dev group | Skip here | It adds a dependency and a gate step, and three subpackages is not "more than a few". It is tracked in `.planning/todos/pending/2026-12-02-hold-the-ingest-layering-rule-with-an-import-linter-contract.md`. Task 2 checks the direction once with `rg` |
| R12 | Tests in `tests/` beside the module; multi-module test at the highest module | Holds | `adapters/tests/` is added by the same rule |
| R13 | Packaging leaves `tests/` out of what is shipped | Apply | `.dockerignore` (Task 1); today the image carries 9 test files |
| R14 | Real code and small real fixtures, no fakes of own modules | Holds | The stub producer stands for the vendor's producer |
| R15 | Types (records, value objects, enums, errors) in `models.py` | Apply | `EventType`, `Mode`, `FailureReason`, `ParseFailure`, `LogEvent`, `DropReason` (Task 2) |
| R16 | Same rule, for the remaining types | Skip | Pydantic boundary models are validation and stay in `parsing/` (Constitution Section 1). `Accepted` pairs two of them, so a `models.py` holding it would import parsing and cycle. `Level` is a private wire detail. The producer protocol and callback aliases are the vendor client's shape and stay in the adapter |
| R17 | `models.py` does no I/O, imports only models; no `models/` folder early | Apply | Task 2 |
| R18 | Controls (timeouts, limits, defaults) in `settings.py` | Apply | Module values, not new environment variables (Task 2) |
| R19 | Same rule, for the Kafka producer options | Skip | The options dict stays in the adapter: it is the client's own configuration, and the registry gate reads the partitioner literal from it |
| R20 | Vocabularies as `StrEnum` in `models.py` | Apply | Log event names and drop reasons, values byte-identical (EP-09, X-04) |
| R21 | Private details stay in their module; no `constants.py` | Holds | Wrapper key, topic prefix, event-type map and health paths stay |
| R22 | Pure logic imports no adapter and does no I/O | Apply | `record.py` and `health.py` lose their clients; the log line is the only output left |
| R23 | The entry point holds no logic | Apply | The per-message flow moves to `ingest.py` |
| R24 | Configuration read once at the entry point | Holds | No change |
| R25 | Secrets from the environment; `.env` ignored with a committed `.env.example` | `.env` ignore holds; skip the example | The service has no secret and reads no `.env` file; an example nothing reads goes stale. The README lists the variable names |
| R26 | Name the kind of each test; README says which command runs which | Apply the README half; skip the marker | No pytest test crosses a real boundary (`--disable-socket`); the boundary test is the Java end-to-end test |
| R27 | Operator tools in `scripts/` importing the package | Skip | The service has none; repo tools live in `/scripts` |
| R28 | `docs/` and `data/` folders | Skip | Decisions live in the root `docs/`; the service writes no file. No empty folders |
| R29 | Generated files are not source and not committed | Skip | `generated/events.py` is imported at runtime, the schema-regen gate (EVT-04) regenerates and diffs it, and the image build runs no generator. The README says so, as the rule asks |
| R30 | Source data and generated artifacts apart | Holds | Input is `schemas/`, output is `generated/` |
| R31 | Few root entries; `.gitignore` at the project root | Holds / skip | Five entries after Task 1; the root `.gitignore` covers the service |
| R32 | A project `CONSTITUTION.md` (`rushmore init`) | Skip | The repo has one; it is updated instead (Tasks 1 and 3) |
| R33 | Exact pins, no ranges, no other dependency file | Holds | The workspace `uv.lock` stays: Constitution Section 4 requires it |
| R34 | Python floor 3.14 | Skip | That is the reference repo's floor; here it is 3.13 (`ruff` target, `check_python_pins.py`, base images) |
| R35 | Repo-wide `ruff` and `bandit` settings, no per-project copy | Holds | Root `[tool.ruff]` selects the `S` family |
| R36 | `moon.yml` and the `gate-*` moon gates | Skip | Tooling of the reference repo; this repo's gate is `scripts/checks/gate.fish` |
| R37 | The skill layout ("Inside a skill") | Skip | The service is not a skill |
</reference_rules>

<tasks>

<task type="auto">
  <name>Task 1: Move the package under src/ and repoint every reader (R4, R13)</name>
  <files>services/hfp-feed-ingest/src/hfp_feed_ingest/ (whole moved tree), services/hfp-feed-ingest/pyproject.toml, services/hfp-feed-ingest/Dockerfile, services/hfp-feed-ingest/test-map.json, .dockerignore, pyproject.toml, scripts/checks/gate.fish, scripts/checks/check_test_map.py, scripts/checks/tests/test_check_test_map.py, scripts/checks/check_event_log_registry.py, scripts/checks/check_schema_regen.fish, scripts/generate/generate_python_models.py, tests/e2e/src/test/java/dev/transitfeed/e2e/HslExample.java, deploy/base/hfp-feed-ingest/kustomization.yaml, docs/engineering-practices/CONSTITUTION.md, docs/spikes/C-019-partitions-and-retention.md</files>
  <action>
Create `services/hfp-feed-ingest/src/` (no `__init__.py` in it) and `git mv` the service's package directory `hfp_feed_ingest` into it, so `generated/`, `tests/` and the fixture travel with it. A pure move in this task: no module content changes except the one below. The import name stays `hfp_feed_ingest`.

Repoint each reader (this list is the result of a `git grep` of the whole tree outside `.planning/`):
- moved `tests/hsl_example.py`: the repository root is now one parent further up (`parents` index 4 becomes 5).
- service `pyproject.toml`: pytest `testpaths` and `pythonpath` become `src`; add `mypy_path = "src"` to `[tool.mypy]`; the two override module patterns are unchanged; rewrite the comment on `package = false` to say the service runs with `src` on the import path.
- `Dockerfile`: only the COPY source gains the `src` segment. The destination under `/app` and the CMD stay.
- `.dockerignore`: add `services/hfp-feed-ingest/**/tests`. Keep it scoped to this service, because `tests/e2e` and the console have their own trees.
- root `pyproject.toml`: the ruff `extend-exclude` entry for the generated directory.
- `gate.fish`, function `check_types`: the mypy argument becomes `src/hfp_feed_ingest`.
- `check_test_map.py`: the `PYTHON_SERVICES` value becomes `src/hfp_feed_ingest`, and the docstring path. This one matters: with the old value the check finds no Python module, still counts the Java ones and exits 0, which is why the verify pins the count.
- `test_check_test_map.py`: `PACKAGE` and the literal map keys and messages gain `src/`.
- `check_event_log_registry.py`: the `--ingest-record` default gains `src/` (Task 2 moves it again).
- `check_schema_regen.fish`: the generated path. `generate_python_models.py`: `OUTPUT_DIR` gains a `"src"` segment, and its docstring path.
- `HslExample.java`: the fixture path.
- `test-map.json`: the key gains `src/`.
- `deploy/base/hfp-feed-ingest/kustomization.yaml`: the comment naming the settings file.
- `CONSTITUTION.md`: the Python case path in Section 2 "Edit-run loop" and the mypy line of Section 3's Command block.
- spike C-019: the `record.py` path in its producer paragraph.

Commit this task alone, so the history shows the move as renames.
  </action>
  <verify>
    <automated>hits=$(git grep -nE 'hfp-feed-ingest/hfp_feed_ingest' -- . ':!.planning'); test $? -eq 1 && test -z "$hits"  # [HEAD=9 EXPECT==0 @909174b]</automated>
    <automated>hits=$(git grep -nP '(?<![/_a-z-])hfp_feed_ingest/' -- . ':!.planning' ':!services/hfp-feed-ingest/src'); test $? -eq 1 && test -z "$hits"  # [HEAD=7 EXPECT==0 @909174b]</automated>
    <automated>ruff check . && ruff format --check . && out=$(uv --directory services/hfp-feed-ingest run mypy --no-incremental src/hfp_feed_ingest 2>&1) && echo "$out" && ! echo "$out" | grep -q 'unused section' && uv --directory services/hfp-feed-ingest run pytest -q | grep -q '^206 passed'</automated>
    <automated>out=$(uv run python scripts/checks/check_test_map.py) && echo "$out" | grep -qx 'checked 23 modules' && uv run pytest scripts/checks/tests -q && kustomize build deploy/overlays/local | uv run python scripts/checks/check_event_log_registry.py && fish scripts/checks/check_schema_regen.fish</automated>
    <automated>docker build -f services/hfp-feed-ingest/Dockerfile -t hfp-feed-ingest:dev . && docker run --rm --network none hfp-feed-ingest:dev python -c "import hfp_feed_ingest.__main__" && found=$(docker run --rm --network none hfp-feed-ingest:dev find /app/hfp_feed_ingest -name tests -o -name 'test_*.py') && test -z "$found"</automated>
  </verify>
  <done>The package is under `src/`, no reader names the old path, 206 tests pass, the test-map check still counts 23 modules, the image imports the entry point and contains no test.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: Adapters, shared types, tunables and the per-message flow (R6, R10, R15, R17, R18, R20, R22, R23)</name>
  <files>services/hfp-feed-ingest/src/hfp_feed_ingest/{models,ingest,record,health,log,settings,__main__,accept,normalize}.py, .../adapters/{__init__,event_log,health_server,mqtt_feed}.py, .../adapters/tests/{__init__,test_event_log}.py, .../parsing/{__init__,feed_payload,topic}.py, .../parsing/tests/{test_feed_payload,test_topic}.py, .../tests/{test_accept,test_ingest,test_log,test_record}.py, services/hfp-feed-ingest/pyproject.toml, services/hfp-feed-ingest/test-map.json, scripts/checks/check_event_log_registry.py, docs/spikes/C-019-partitions-and-retention.md</files>
  <behavior>
    - `ingest_message` with the HSL example topic and payload calls `send` once, with key "0055/01216" and a record whose `delay_seconds` is -600 (the wire `dl` is 600).
    - `ingest_message` with an empty payload never calls `send` and prints one line: event "parse_failure", reason "json_decode_error", and the topic.
    - `record` calls `send` once with key "0055/01216" and the Avro dict of the position.
    - `EventLogProducer.send` keeps every behaviour the producer cases assert today: key and value produced, poll after produce, one retry on a full queue, two named drops, delivery reports.
  </behavior>
  <action>
Write the new cases first and read them red, then make the change. Move existing comments and docstrings with the code they explain; add no restating comments. Expected values are literals written in the test (X-02), including the topic string in the new ingest cases' assertions; one act per new case (X-03).

Dependency direction to hold: `models` and `settings` import nothing from the project; `log` imports only `models`; `parsing` and the stage modules never import an adapter; adapters import only `models`, `settings` and `log`; only `__main__` imports adapters.

1. `models.py`: move in `EventType` and `Mode` (from `parsing/topic.py`) and `FailureReason` and `ParseFailure` (from `parsing/__init__.py`, with the note that these reasons are not the Phase 2 outcome). Add `StrEnum`s `LogEvent` (mqtt_connected, mqtt_disconnected, parse_failure, record_dropped, delivery_failed) and `DropReason` (queue_full, serialization_failed). Every string value stays byte-identical (EP-09). `parsing/__init__.py` keeps its boundary docstring only. Repoint every import, tests included; re-export nothing from the old places. Add `hfp_feed_ingest.models` to the mypy `disallow_any_expr` override, since `ParseFailure` was covered by it as part of `parsing`.
2. `settings.py`: move in `LIVENESS_TIMEOUT`, `MAX_PAYLOAD_BYTES` (with its T-01-18 comment), `POLL_ON_FULL_QUEUE_SECONDS` and `FLUSH_SECONDS`; the two reconnect delays become one `IntEnum` `ReconnectDelaySeconds` with `MIN` 1 and `MAX` 30 (EP-13). These are module-level values: add no field to `Settings` and no environment variable. Say so in the module docstring.
3. `log.py`: type the `event` parameter as `LogEvent`; use members at every call site, and `DropReason` members for the two drop reasons. `test_log.py` passes the member and keeps its literal expected output.
4. `record.py` keeps `record_key` (with its one-way-door comment), `to_avro`, a `Send` alias (key and Avro dict to None) and a stage function `record(vehicle_position, send)`. It imports no client library.
5. `adapters/event_log.py`: the producer protocol, the two callback aliases, the no-op default and the class, renamed `EventLogProducer`; its `record` method becomes `send(key, avro_record)`. Carry over unchanged: `from_settings` with its docstring, the registry version lookup, the serializer options, the producer options dict with the partitioner comment (the registry gate parses that dict literal), both drop branches, the delivery report and `flush`.
6. `adapters/health_server.py`: `serve_health(respond, port)`, where `respond` maps a request path to a status and body, so the adapter imports no health logic. `health.py` keeps `HealthState` and `health_response` and imports its timeout from `settings`.
7. `adapters/mqtt_feed.py`: class `MqttFeed(settings, on_connected, on_disconnected, on_message)` with `run()` (async connect, then loop forever retrying the first connection) and `stop()` (disconnect). Callbacks hand plain values out: the reason as `str`, the topic as `str`, the payload as `bytes`. Subscribe stays inside the connect callback and before `on_connected`, with its comment. Reconnect delays come from `ReconnectDelaySeconds`. The SPIKE-01 paragraph of the old entry-point docstring moves here.
8. `ingest.py`: `ingest_message(topic, payload, *, clock, send)`: accept; on a `ParseFailure` log and return; otherwise normalize and record. `Accepted` stays in `accept.py` (R16).
9. `__main__.py`: wiring only, in today's order: settings, health state, producer from settings with the two health hooks, producer ready, health server thread with `functools.partial` of `health_response`, feed with three small callbacks (health update plus log line; for a message, `message_seen` then `ingest_message` with `producer.send`), SIGTERM handler calling `feed.stop()`, `feed.run()`, then `producer.flush()` and server shutdown.
10. Tests: move the producer cases of `test_record.py` into `adapters/tests/test_event_log.py`, acting through `send` with the literal key and a literal dict, with case and helper names that say producer after the new class; split the two cases there that have two acts (successful versus failed delivery logging; produced versus delivered), as X-03 asks of a case when its file changes. `test_record.py` keeps the key and Avro cases and gains the `record` case. New `tests/test_ingest.py` with the two cases above. Both new `__init__.py` files are empty.
11. `test-map.json`: add `models.py` as unit, `adapters/mqtt_feed.py` and `adapters/health_server.py` as end-to-end (keys relative to the service root, with `src/`).
12. Point the registry check's `--ingest-record` default and the spike C-019 sentence at `adapters/event_log.py`.

Show each new or moved test file can go red (project CLAUDE.md, "Test tasks"), restoring the line after each, and name the lines in the SUMMARY: for `test_ingest.py` remove the `record` call, then the parse-failure log; for `test_record.py` swap the two key arguments inside `record`; for `test_event_log.py` remove the produced hook call. For the mypy override, add one temporary line to `models.py` that yields an `Any` expression (a `json.loads` result), see mypy reject it, remove it.

Then check the shutdown path once, which no test covers. Under `build/sigterm-check/` (ignored by git, delete afterwards): start the pinned mosquitto image named in `ThinPathStack.java` with `tests/e2e/src/test/resources/mosquitto.conf`, published on 127.0.0.1:18839; write a few-line harness that replaces `EventLogProducer.from_settings` with one returning an object whose `send` and `flush` print what they got, then calls the real `main()`. Run it from the repository root with the workspace interpreter itself (not through `uv run`, so the signal reaches Python), `PYTHONPATH` at the service's `src`, `MQTT_HOST` and `MQTT_PORT` at the container, dummy `KAFKA_BOOTSTRAP_SERVERS` and `SCHEMA_REGISTRY_URL`, `HEALTH_PORT` 18840. Expect, in order: the mqtt_connected line; `/healthz/ready` answering `ok`; after publishing the fixture's topic and payload with `mosquitto_pub` inside the container, a send for key 0055/01216; after SIGTERM, the mqtt_disconnected line, the flush print and exit code 0 within 10 seconds. Remove the container and the directory.
  </action>
  <verify>
    <automated>hits=$(rg -l '^\s*(from|import) (confluent_kafka|paho|http\.server)' services/hfp-feed-ingest -g '*.py' -g '!**/tests/**' -g '!**/generated/**' -g '!**/adapters/**'); test $? -eq 1 && test -z "$hits"  # [HEAD=3 EXPECT==0 @909174b]</automated>
    <automated>test "$(rg -l 'hfp_feed_ingest\.adapters' services/hfp-feed-ingest -g '*.py' -g '!**/adapters/**')" = "services/hfp-feed-ingest/src/hfp_feed_ingest/__main__.py" && test -d services/hfp-feed-ingest/src/hfp_feed_ingest/adapters && test -z "$(rg -n '^from hfp_feed_ingest\.' services/hfp-feed-ingest/src/hfp_feed_ingest/adapters -g '!**/tests/**' | rg -v 'hfp_feed_ingest\.(models|settings|log) import')"</automated>
    <automated>hits=$(git grep -nwE 'Recorder' -- . ':!.planning'); test $? -eq 1 && test -z "$hits"  # [HEAD=16 EXPECT==0 @909174b]</automated>
    <automated>ruff check . && ruff format --check . && out=$(uv --directory services/hfp-feed-ingest run mypy --no-incremental src/hfp_feed_ingest 2>&1) && echo "$out" && ! echo "$out" | grep -q 'unused section' && uv --directory services/hfp-feed-ingest run pytest -q | grep -q '^211 passed'</automated>
    <automated>out=$(uv run python scripts/checks/check_test_map.py) && echo "$out" | grep -qx 'checked 28 modules' && uv run pytest scripts/checks/tests -q && kustomize build deploy/overlays/local | uv run python scripts/checks/check_event_log_registry.py</automated>
    <automated>fish scripts/cluster/build_images.fish && ./gradlew :tests:e2e:test --rerun</automated>
  </verify>
  <done>211 tests pass (206, plus one record case, two ingest cases and two split cases), the test-map check counts 28 modules, client libraries are imported only under `adapters/`, the end-to-end test passes against the rebuilt image, and the SIGTERM sequence was observed.</done>
</task>

<task type="auto">
  <name>Task 3: Service README, Constitution rows, and the fast gate (R1, R26, R29)</name>
  <files>services/hfp-feed-ingest/README.md, docs/engineering-practices/CONSTITUTION.md, docs/rushmore/entity-router-polyglot.md</files>
  <action>
README, in this order: what the service is; how to run it (in the cluster with `scripts/cluster/up_cluster.fish`; by hand from the repository root, with `PYTHONPATH` at the service's `src`, `uv run --project services/hfp-feed-ingest python -m hfp_feed_ingest`, needing a Kafka broker and a registry that already holds the subject; the environment variable names, with the two required ones marked); how to test it (unit: `uv --directory services/hfp-feed-ingest run pytest`; types: the mypy command; end to end: build the images, then the Gradle e2e task with `--rerun`), saying which command runs which kind; a short module map with the dependency direction of Task 2; and "Differences from the Python layout reference", one line with its reason for each Skip row and the one relaxation (R10) of this plan's `reference_rules` table, written for a reader who has not seen this plan. State that `generated/` is committed and why (R29). Describe the product and its constraints only, with no motive for the project.

Constitution: in Section 1's layering paragraph, say that a Python service keeps its package under `src/<package>/`, its outside-system clients in `adapters/` (imported only by the entry point), its shared types in `models.py`, and that departures from the layout reference are in the service README. Add a "Python types module" row to the Domain table and a "Python adapter module" row to the Boundary-Out table, both with enforcement "none" and review-only, source the Python layout reference. Change the Python half of the "Constants module" row: a tunable is in the service's `settings.py`, a vocabulary is a `StrEnum` in `models.py`, a private detail stays in its module (the Java half is unchanged). Extend the two places that name where `disallow_any_expr` applies (parsing module row, Section 3 Python paragraph) with `models`. Make the same row additions and change in `docs/rushmore/entity-router-polyglot.md`.

Run every command the README states that can run without a live broker (the unit and type commands, and an import of `hfp_feed_ingest.__main__` with the by-hand `PYTHONPATH` and interpreter). Then run `fish scripts/checks/gate.fish --fast` once, in the background (about 13 minutes). Fix what comes from files of this plan; report a failure from elsewhere (for example a new scanner advisory) in the SUMMARY without fixing it.
  </action>
  <verify>
    <automated>test "$(grep -c 'Differences from the Python layout reference' services/hfp-feed-ingest/README.md)" -ge 1  # [HEAD=error:2 EXPECT>=1 @909174b]</automated>
    <automated>test "$(grep -c 'Python adapter module' docs/engineering-practices/CONSTITUTION.md)" -ge 1  # [HEAD=0 EXPECT>=1 @909174b]</automated>
    <automated>test "$(grep -c 'Python adapter module' docs/rushmore/entity-router-polyglot.md)" -ge 1  # [HEAD=0 EXPECT>=1 @909174b]</automated>
    <automated>PYTHONPATH=services/hfp-feed-ingest/src uv run --project services/hfp-feed-ingest python -c "import hfp_feed_ingest.__main__" && fish scripts/checks/gate.fish --fast</automated>
  </verify>
  <done>The README exists with its run and test commands checked, the Constitution and the router describe the new layout, and the fast gate passes (or only fails outside this plan's files, reported).</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| HSL MQTT broker to parser | Untrusted topic and payload |
| Kubelet or any pod to health server | Unauthenticated HTTP |
| Ingest to Kafka and Schema Registry | The producer must not publish an unreviewed schema |
| Ingest to log store | Untrusted topic text enters log lines |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-sof-01 | Denial of service | payload cap moved to `settings.py` | medium | mitigate | Value stays 8192; the 8192 and 8193 boundary cases and the literal 8192 case in `test_accept.py` stay green |
| T-sof-02 | Information disclosure | `adapters/health_server.py` | low | mitigate | One word and a status only (T-01-20); `health_response` unchanged, its tests kept |
| T-sof-03 | Tampering | `adapters/event_log.py` | high | mitigate | Serializer options (no auto registration, latest version) and the lookup at start move verbatim (T-01-21); end-to-end test against a real registry |
| T-sof-04 | Information disclosure | runtime image | low | mitigate | Tests and fixtures excluded by `.dockerignore`, checked in the built image |
| T-sof-05 | Tampering | `log.py` | medium | mitigate | `json.dumps` stays; the forged-line case in `test_log.py` stays |
| T-sof-SC | Tampering | npm/pip/cargo installs | high | accept | This plan installs and adds no package |
</threat_model>

<verification>
- `git status --porcelain` shows nothing of this plan left uncommitted and no `build/sigterm-check/`.
- `docker ps -a` shows no leftover mosquitto container from the shutdown check.
- Environment variable names, the image CMD, the producer options and every log string are unchanged (`git diff 909174b --stat -M` shows the moves as renames).
</verification>

<success_criteria>
- Every Apply row of `reference_rules` is in the tree; every Skip row is in the service README with its reason.
- Unit tests, type check, repository checks, registry check, schema regeneration, end-to-end test and fast gate pass.
- No file, import or document outside `.planning/` names an old path or the old class.
</success_criteria>

<output>
Create `.planning/quick/261202-sof-refactor-ingest-service-according-to-this-file-docs-referenc/261202-sof-SUMMARY.md` when done. Name in it the line flipped for each new or moved test file, the observed SIGTERM sequence, that the Constitution's Python constants rule changed (R18), and that the layer list sketched in the import-linter todo (R11) predates the new modules.
</output>
