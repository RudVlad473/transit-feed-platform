---
phase: 01-thin-path
plan: 09
subsystem: ingest
tags: [python, paho-mqtt, confluent-kafka, avro, pydantic, mypy, docker, hfp]
requires:
  - phase: 01-thin-path
    provides: "plan 01-01 package review, 01-03 ingest-library pins (C-015), 01-05 generated models, 01-07 approved contracts"
provides:
  - "services/hfp-feed-ingest: parse, normalize and Avro-encode one HFP Position report, keyed operator_id/vehicle_number"
  - "Recorder: confluent producer plus registry Avro serializer (no auto-register, latest version, murmur2_random)"
  - "liveness and readiness endpoints on 8080, one Settings model, a digest-pinned non-root image hfp-feed-ingest:dev"
  - "uv workspace member wiring: root [tool.uv.workspace], one root uv.lock, check_python_pins accepts a locked member"
affects: [01-12 end-to-end test, 01-15 registry management and checks, 01-16 manifests, Phase 2 ING-02 ING-04]
status: complete
commits: 3
plan_head_before: c4305941b025e248df4acdf63f7ac573d3bb3c1a
plan_head_after: 382d11de21e0866a8c7134445d158faec3abe89d
actuals:
  tokens: 19500
  tasks: 3
  commits: 3
tech-stack:
  added: [paho-mqtt 2.2.0, confluent-kafka[avro] 2.16.2, fastavro 1.13.1, dataclasses-avroschema 0.71.3, pydantic 2.14.4, pydantic-settings 2.16.3, mypy 2.4.1]
  patterns: ["stage verbs accept/normalize/record", "parse_<shape> returns the model or a named ParseFailure", "clock injected as a callable", "structured JSON log line per event"]
key-files:
  created:
    - services/hfp-feed-ingest/pyproject.toml
    - services/hfp-feed-ingest/Dockerfile
    - services/hfp-feed-ingest/test-map.json
    - services/hfp-feed-ingest/hfp_feed_ingest/accept.py
    - services/hfp-feed-ingest/hfp_feed_ingest/normalize.py
    - services/hfp-feed-ingest/hfp_feed_ingest/record.py
    - services/hfp-feed-ingest/hfp_feed_ingest/health.py
    - services/hfp-feed-ingest/hfp_feed_ingest/settings.py
    - services/hfp-feed-ingest/hfp_feed_ingest/log.py
    - services/hfp-feed-ingest/hfp_feed_ingest/__main__.py
    - services/hfp-feed-ingest/hfp_feed_ingest/parsing/topic.py
    - services/hfp-feed-ingest/hfp_feed_ingest/parsing/feed_payload.py
  modified:
    - pyproject.toml
    - uv.lock
    - scripts/checks/check_python_pins.py
    - scripts/checks/tests/test_check_python_pins.py
key-decisions:
  - "Produce work stays inside the paho callback (the 01-03 stall question): the spike ran that shape for 10 minutes with no loss and no disconnect, a stall past the 60 s keepalive reconnects and on_connect resubscribes, and a hung loop fails liveness"
  - "from_settings fetches the latest schema version at start: a missing subject or unreachable registry stops the process at start, and the serializer then caches that version for good, so a registry restart cannot reach a running service"
  - "payload stop is accepted as text or integer: the live feed sends an integer for most messages although the HSL page says String; normalize writes stop_id as text"
  - "a sixth FailureReason, INVALID_TOPIC, covers a malformed topic and an unknown mode"
requirements-completed: [ING-01, ING-03, EVT-02, VER-02, VER-04, VER-05, VER-06, PLAT-05, PLAT-06]
---

# Phase 01 Plan 09: hfp-feed-ingest Summary

The ingest service parses each HFP Position report over its whole shape, normalizes it once, and writes it as Avro through the registry to `hfp.vehicle-position.v1` keyed `operator_id/vehicle_number`; it ships as a digest-pinned non-root image.

## Tasks

| Task | Commit | What |
|------|--------|------|
| 1 tracer | 4f3331f | uv workspace member, `parse_topic`, `parse_feed_payload`, `accept`, `normalize`, `record_key`, `to_avro`; the HSL documentation example through a real Avro round trip |
| 2 | 29556e6 | `Recorder`, `Settings`, `HealthState`, `log_event`, `__main__`, and the boundary and negative tests |
| 3 | 382d11d | Dockerfile with two digest-pinned bases |

## Verification (all run in this worktree)

- `ruff check . && ruff format --check .`: pass.
- `uv run pytest -q` (root, repository checks): 225 passed.
- Service tests, `uv run --directory services/hfp-feed-ingest pytest -q`: 199 passed, in random order (`--randomly-seed=` in the header) with `--disable-socket`; also under Python 3.13 (the floor; the default env is 3.14.7).
- `uv run --directory services/hfp-feed-ingest mypy hfp_feed_ingest`: no issues in 25 files, `strict` everywhere and `disallow_any_expr` on `parsing/` and `settings`. The plan's command from the repository root does not read the service's `[tool.mypy]` (mypy looks in the current directory), hence `--directory`.
- `fish scripts/checks/check_schema_regen.fish`, `check_test_map.py --root .`, `check_python_pins.py`, `check_image_digests.py --root .`, `uv lock --check`: all exit 0.
- Image: `docker build` 55 s on a cold cache for the build stage and runtime pull of the bases; `docker image inspect` size 62,769,359 bytes; `id -u` prints 10001; exposed port 8080; starting it without configuration stops with a pydantic "Field required" error.
- Mutation spot checks, each killed: `normalize_delay` without the negation (fails at 84), delay tested by truthiness (4 tests fail, including zero), a changed key format (8 tests fail).
- RED seen first for the tracer (module missing) and for the `stop` integer fix (2 tests failed before the fix, pass after).
- Not asked by the plan, run anyway and read: 20 s of the live feed (19,718 VP messages) through accept, normalize and a fastavro encode against `schemas/VehiclePosition.avsc`: 0 failures after the `stop` fix (8,186 of 19,634 failed before it). The spike stack (Kafka 4.3.2, registry 8.4.1) with the built image: ready and live answered 200, about 16,700 records landed across 3 partitions in 26 s, a record read back keyed `0055/01216` decoded to the expected fields, an unregistered subject stopped `from_settings` with a registry 404, and `docker stop` exited 0 in under a second. The stack and container were removed afterwards.

## Deviations from Plan

**1. [Rule 1 - Bug] The live feed sends `stop` as an integer.** Found by the live run: the HSL page types it String, strict parsing rejected 42% of real messages as INVALID_PAYLOAD. Fix: `stop: str | int | None`, `normalize` writes `str(stop)`; tests for both shapes and for float, bool, list, object (invalid). Commit 29556e6. The same page's payload example has `lat` and `long` swapped, and carries `oper 12, veh 10` against the topic's `0055/01216`; the fixture keeps both verbatim, so the example itself exercises a divergent `oper`.

**2. [Rule 3 - Blocking] `check_python_pins.py` demanded a `uv.lock` beside every pyproject.toml**, but a workspace member has none (one root lock). It now also accepts a member listed in the root `[tool.uv.workspace]` when the root has a `uv.lock`; three tests added (member passes, no root lock fails, a project outside the members still needs its own). Commit 4f3331f. The plan's `services/hfp-feed-ingest/uv.lock` is therefore not a file; the root `uv.lock` holds it.

**3. [Rule 1 - Bug] The library raises `SchemaRegistryError`, not only `SerializationError`**, for a missing subject, and `httpx2.ConnectError` for an unreachable registry. `Recorder.record` catches `SerializationError` and `SchemaRegistryError`. The connect error is deliberately not caught per message: `from_settings` fetches the latest version once at start (fail fast), and the serializer's default cache never expires, so it cannot occur on a running service. Not verified: a registry that restarts mid-run (the cache behaviour was read from the library source, not exercised).

**4. [Rule 2 - Missing] `FailureReason.INVALID_TOPIC`** added to the plan's five reasons; the plan's topic tests (malformed topic, unknown mode) need a reason. A topic whose event type is not vp, arr or dep is UNSUPPORTED_EVENT_TYPE; arr and dep parse but `accept` rejects them as unsupported until Phase 2.

**5. [Rule 3] Layout and tooling adjustments:** `parse_feed_payload` parses in three steps (`JsonValue` check, wrapper key, model) instead of mapping pydantic's `errors()`, because `ErrorDetails` is typed `Any` and `disallow_any_expr` forbids it; the payload is under 8 KiB, so the double parse is free. Settings is also under `disallow_any_expr` (CONVENTIONS puts env parsing in the checked boundary). `tests/` and `parsing/tests/` carry an `__init__.py` so the shared helper `tests/hsl_example.py` imports by package path. `log.py` (one `log_event` function, with `tests/test_log.py`) is a file the plan did not list. `Settings`: `kafka_bootstrap_servers` and `schema_registry_url` have no default (the manifest supplies them). `[tool.ruff.lint.isort] known-first-party` added to the root pyproject.toml. `hfp_feed_ingest.settings` in the mypy override and `Level` as one `IntEnum` for the topic positions follow the new enum rule; the other constants (timeouts, byte cap, wrapper key) belong to no set.

## Known risks and not verified

- Not verified: the Kafka 4.3.2 hop under sustained load through this code (plan 01-12 owns it); only the 26 s smoke above.
- Not verified: Python 3.13 inside the image at runtime beyond importing the libraries and starting (it did start; the tests ran under 3.13 on the host).
- `ubus` and `robot` topics (HSL page) are not in `Mode`, so each is an INVALID_TOPIC line in the log. None appeared in 19,718 live messages; the volume is unmeasured. Phase 2 (ING-02, ING-04) owns Ignored and Rejected counting.
- `uv.lock` holds 51 packages. Plan 01-01 reviewed the named packages; the transitive ones (for example `httpx2`, `authlib`, `cryptography`, `avro`, `requests`) were not individually reviewed, as the spike also noted.
- Host port 8080 was taken by another local application during the smoke run, so the container ran with `HEALTH_PORT=18080`; the default stays 8080 as the plan says.
- `docker buildx` is absent, so the digests were read with `docker pull` and `docker image inspect` (index digests). The build used the legacy builder.
- Constitution Sections 2, 3 and 6 now describe tooling that exists (`uv run pytest`, mypy, a Dockerfile); `rushmore update` is due before the phase ships (CLAUDE.md).
- Estimate: 90,000 tokens, 23 files planned. Actual diff about 19,500 tokens on the same chars/4 scale, 28 files (the planned 23 plus `log.py` and its test, two `__init__.py`, `hsl_example.py`, the pins-check change and its test, the root pyproject.toml and uv.lock). Context used by the agent itself was not measured.

## Known Stubs

None.

## Threat Flags

None beyond the register: T-01-18 (whole-shape parsing, 8192 cap, named failures), T-01-19 (key from the topic only, divergent-`oper` test), T-01-20 (one-word health answers, no detail), T-01-21 (`auto.register.schemas` false) are all implemented. The start-up registry fetch adds one outbound call to the registry at start; it is the same trust boundary.

## Self-Check: PASSED

Commits 4f3331f, 29556e6, 382d11d exist on `worktree-agent-ab85199c5dbac930e` and descend from c430594; `services/hfp-feed-ingest/Dockerfile`, `test-map.json`, `pyproject.toml` and the modules listed above exist; the working tree was clean before this file was written.
