---
phase: quick-261202-sof
plan: 01
subsystem: ingest
tags: [refactor, src-layout, adapters, hfp-feed-ingest]
status: complete
requirements-completed: []
key-files:
  created:
    - services/hfp-feed-ingest/README.md
    - services/hfp-feed-ingest/src/hfp_feed_ingest/models.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/ingest.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/event_log.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/mqtt_feed.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/health_server.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/tests/test_event_log.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_ingest.py
  modified:
    - docs/engineering-practices/CONSTITUTION.md
    - docs/rushmore/entity-router-polyglot.md
    - scripts/checks/check_event_log_registry.py
key-decisions:
  - "The Python constants rule in the Constitution changed (R18): a tunable lives in settings.py, a vocabulary is a StrEnum in models.py, a private detail stays in its module; it replaces constants.py"
  - "The layout reference moved on 2026-12-02 to custom-ai-skills docs/reference/architecture-presets/general-python.md; README and Constitution cite the new path"
  - "The disallow_any_expr sentences in the Constitution and router were not extended with models: a mypy-enforced rule does not go in the Constitution (project CLAUDE.md)"
commits: 3
plan_head_before: 9055a85bfcadcd796b0f2046d83ffc0085f43ef2
plan_head_after: a9a3922e2cac753d3e71cde77ca4c0b7ca059698
actuals:
  tasks: 3
  commits: 3
completed: 2026-12-03
---

# Quick 261202-sof: ingest service in the Python layout reference's shape

The ingest package is under `src/`, the outside-system clients are only in `adapters/`, the shared
types are in `models.py`, the per-message flow is in `ingest.py`, and the service has a README that
lists its departures from the reference. The Kafka key, record, producer and serializer options,
log strings, health answers, environment variable names and image CMD are unchanged.

## Commits

| Task | Commit    | What                                                    |
| ---- | --------- | ------------------------------------------------------- |
| 1    | `a6680a9` | move the package under `src/`, repoint every reader     |
| 2    | `efc640e` | adapters, shared models, tunables, `ingest_message`     |
| 3    | `a9a3922` | service README, Constitution and router rows            |

## Verification run

| Check | Result |
| ----- | ------ |
| Unit tests | 206 before and after the move; 211 after Task 2 |
| mypy `src/hfp_feed_ingest` | clean, 34 files (25 before) |
| `ruff check`, `ruff format --check` | clean |
| `pytest scripts/checks/tests` | 226 passed |
| Event-log registry check | passes; pointed at `record.py` it exits 1 ("no partitioner literal found") |
| Schema regeneration check | passes (run after Task 1; no schema or generator logic changed later) |
| Images (`build_images.fish`) | built; the ingest image imports `__main__`, holds `adapters/`, holds no `tests` directory or `test_*.py` |
| `./gradlew :tests:e2e:test --rerun` | 5 of 5 passed against the rebuilt images |
| `gate.fish --fast` | passed, 22 steps, none failed or skipped |
| README commands without a broker | unit, types, by-hand import; with no variables set, `python -m hfp_feed_ingest` fails naming exactly the two required ones |

Dependency direction was checked once with `rg`: no client library is imported outside
`adapters/`, only `__main__` imports `adapters/`, and the adapters import only `log`, `models` and
`settings`. No gate holds this.

## Moved tests

Collected cases per file are unchanged except where the producer cases moved: `test_record.py` went
from 17 to 6, and `adapters/tests/test_event_log.py` holds 14. The difference of 3 is the new
`record` case plus the two splits the plan asked for (delivery logging; produced against
delivered). `test_ingest.py` adds 2, so 206 + 5 = 211.

Every removed assertion line reappears in the diff `a6680a9..efc640e`, with the stub variable
renamed from `producer` to `stub`. The producer cases now act through `send` with a literal key and
dict. The other edited test files changed imports only, and `test_log.py` passes the enum member
while keeping its literal expected output.

## Tests shown red

New cases were first run before the code existed (import errors). Then, one line at a time, each
restored and green afterwards:

| Test file | Production line flipped | Result |
| --------- | ----------------------- | ------ |
| `tests/test_ingest.py` | `ingest.py`: `record(normalize(accepted, clock), send)` replaced by `return` | send case failed |
| `tests/test_ingest.py` | `ingest.py`: the `log_event(LogEvent.PARSE_FAILURE, ...)` line removed | parse-failure case failed |
| `tests/test_record.py` | `record.py`: the two arguments of `record_key` swapped inside `record` | new `record` case failed |
| `adapters/tests/test_event_log.py` | `adapters/event_log.py`: `self._on_produced()` removed | both produced-hook cases failed |

mypy override: a temporary `json.loads` line in `models.py` was rejected with
`Expression has type "Any"`, then removed.

## Shutdown path (run once, by hand)

Real `main()` with only `EventLogProducer.from_settings` replaced by a printing producer, against
the pinned mosquitto image on 127.0.0.1:18839:

1. `{"event": "mqtt_connected", "reason": "Success"}`
2. `/healthz/ready`: 200 `ok`
3. after publishing the fixture: send for key `0055/01216`, `delay_seconds` -600
4. after SIGTERM: `{"event": "mqtt_disconnected", "reason": "Normal disconnection"}`, then flush
5. exit code 0 after 0.57 s

The container and `build/sigterm-check/` are gone (Docker showed the container as `Dead` for a
while before removing it).

## Deviations from the plan

1. **Reference path.** `docs/reference/python-project-layout/README.md` no longer exists; commit
   `96891ee9` in custom-ai-skills moved it, text unchanged by that commit's message.
2. **Test-map work dropped** (VER-03 removed before this run): no `test-map.json` or
   `check_test_map` file was touched, so the plan's step 11 and its module counts do not apply.
3. **`disallow_any_expr` prose not extended** (see key decisions). `pyproject.toml` has the
   override for `models`.
4. **Counts re-measured:** 226 repository-check tests, not the plan's 270.
5. **Line-width fixes:** the generator's docstring was re-wrapped, and "plan 01-12" in the
   `__main__` docstring became "01-12".
6. **One small rename:** the inner closure `send` in `_produce` is now `produce_once`, so it does
   not read as the new `send` method.
7. **Task 2 is one commit**, with no separate failing-test commit.

One ordering difference: the MQTT adapter now reads `message.topic` and the payload before
`health.message_seen()` runs. It could only show if the topic were not valid UTF-8, where the
callback raises in both versions.

## Open points for the user

- The layer list in the pending `import-linter` todo (R11) predates `models`, `ingest` and
  `adapters/`, so it needs updating before use. The todo file was left untouched.
- `EP-10`'s example names `constants.py`, while its rule says "a constants module". The project's
  engineering preferences have no override for the new `settings.py` / `models.py` homes, so a
  reviewer may raise it. None was added.
- X-03: the serialization-failure case still calls `send` twice ("keeps running"). The plan named
  only the two other cases to split, so its assertions were left as they were.

## Not done

- Nothing was applied to the running cluster. It was not redeployed, so it does not run this code
  yet; `up_cluster.fish` and a by-hand run against a live broker were not run.
- `gate.fish --full`, `/review-tests`, `/rushmore review` and `rushmore update` were not run.

## Known stubs

None.

## Self-Check: PASSED

The eight created files are tracked in `a9a3922`'s tree (the gate and tests ran over them), and
commits `a6680a9`, `efc640e` and `a9a3922` are on `main`.
