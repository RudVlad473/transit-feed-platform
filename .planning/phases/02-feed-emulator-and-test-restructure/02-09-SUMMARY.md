---
phase: 02-feed-emulator-and-test-restructure
plan: 09
subsystem: ingest
tags: [testcontainers, integration-test, kafka, schema-registry, mosquitto, ryuk, hypothesis]
status: complete
completed: 2026-12-04
requires:
  - phase: 02-01
    provides: "approval of testcontainers 4.15.0 and ryuk 0.14.0; services/mosquitto/Dockerfile"
  - phase: 02-04
    provides: "the FeedPayload bounds and the seed-printing conftest"
  - phase: 02-06
    provides: "the cluster plans before this one, so the container run and a stack run do not compete"
  - phase: 02-08
    provides: "the cluster plans before this one"
provides:
  - "hfp-feed-ingest integration tests: the service process against real Mosquitto, Kafka and Schema Registry"
  - "pytest marker integration, excluded from the default run"
  - "gate --full steps build-broker-image and pytest-hfp-feed-ingest-integration"
  - "build_images.fish takes optional service names"
affects: [02-12, 02-15]
tech-stack:
  added: ["testcontainers 4.15.0 (dev group; brings docker 7.2.0, wrapt 2.5.2, pywin32 312 on Windows)"]
  patterns:
    - "A marker report of its own vehicle is awaited before counting records, instead of a quiet-period timeout"
    - "The test registers its Ryuk session itself and requires the ACK"
key-files:
  created:
    - services/hfp-feed-ingest/src/hfp_feed_ingest/tests/conftest.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_service_integration.py
  modified:
    - services/hfp-feed-ingest/pyproject.toml
    - uv.lock
    - scripts/checks/check_image_digests.py
    - scripts/checks/tests/test_check_image_digests.py
    - scripts/checks/gate.fish
    - scripts/cluster/build_images.fish
    - services/hfp-feed-ingest/README.md
key-decisions:
  - "Ryuk 0.14.0 stays; the fixture registers the session itself, because testcontainers 4.15.0 loses its own registration to a start race"
  - "The ingest's integration tests use containers the test starts, not the cluster"
requirements-completed: [VER-12]
actuals:
  tokens: 5423
  tasks: 2
  commits: 2
commits: 2
plan_head_before: 103248a2d53e9654b74b505453d817f5bfbda9e1
plan_head_after: 5efd3f3fe8581be6ad6f3fb21c086c8a76df3f1d
coverage:
  - id: D1
    description: "One published report gives one record keyed 0055/01216 with the documented values, through real containers"
    requirement: "VER-12"
    verification:
      - kind: integration
        ref: "src/hfp_feed_ingest/tests/test_service_integration.py#test_one_published_report_is_recorded_under_its_vehicle_with_the_documented_values"
        status: pass
      - kind: integration
        ref: "src/hfp_feed_ingest/tests/test_service_integration.py#test_startup_output_says_the_service_is_not_in_a_test_environment"
        status: pass
    human_judgment: false
  - id: D2
    description: "Malformed and out-of-range messages are dropped, the following report is recorded, the process keeps running"
    requirement: "VER-12"
    verification:
      - kind: integration
        ref: "src/hfp_feed_ingest/tests/test_service_integration.py#test_malformed_messages_are_dropped_and_the_following_report_is_recorded"
        status: pass
      - kind: integration
        ref: "src/hfp_feed_ingest/tests/test_service_integration.py#test_values_the_record_cannot_hold_are_dropped_and_the_service_keeps_running"
        status: pass
    human_judgment: false
  - id: D3
    description: "Five generated runs against the real broker show every copy recorded"
    requirement: "VER-12"
    verification:
      - kind: integration
        ref: "src/hfp_feed_ingest/tests/test_service_integration.py#test_every_copy_of_a_report_is_recorded"
        status: pass
    human_judgment: false
  - id: D4
    description: "The unit run needs no Docker and leaves the integration tests out"
    requirement: "VER-12"
    verification:
      - kind: unit
        ref: "uv --directory services/hfp-feed-ingest run pytest (237 passed, 5 deselected)"
        status: pass
    human_judgment: false
  - id: D5
    description: "The full gate builds mosquitto:dev and runs the integration tests"
    requirement: "VER-12"
    verification: []
    human_judgment: true
    rationale: "Both step commands were run on their own; gate.fish --full and the CI workflow were not run"
  - id: D6
    description: "A killed test run leaves no container behind"
    verification:
      - kind: manual_procedural
        ref: "orphan probe: a process exiting without cleanup, without and with register_with_ryuk"
        status: pass
    human_judgment: false
---

# Phase 2 Plan 09: the ingest against real dependencies

The ingest now has five integration cases that run the real service process against a Mosquitto,
Kafka and Schema Registry the tests start, with one command and in the full gate. Duration about
23 min, 2026-12-04T13:20:21Z to 13:43:22Z.

## Commits

| Task | Commit | What |
|---|---|---|
| 1 | `ac83649` | testcontainers, the marker, the fixtures, the first two cases, the digest allow entry |
| 2 | `5efd3f3` | the three input cases, the gate steps, named image builds, the README |

## Spike: boot time and memory

Cluster paused the whole time; images already on the host.

| Reading | First run | Second run |
|---|---|---|
| Setup of containers, topic, subjects and service (pytest `--durations`) | 46.2 s | 17.7 s |
| `free -m` used / available before | 5156 / 3784 MB | 5079 / 3860 MB |
| Peak used / lowest available during (1 s samples) | 5869 / 3070 MB | 5802 / 3138 MB |

- The whole run of five cases took about 20 to 22 s in the later runs. Why the first setup took
  46 s was not looked into.
- Heaps are capped: Kafka 512 MB, registry 256 MB.
- `mosquitto:dev` starts as uid 10001 with `/mosquitto-no-auth.conf`.

## Evidence

- `pytest -m integration`: 5 passed, in the three runs of the final five cases. Seeds printed.
- `--hypothesis-show-statistics`: 5 passing examples, stopped at `max_examples=5`.
- Unit run: 237 passed, 5 deselected. Digest check tests 48 passed; the check over the repository 53
  references. `uv lock --check`, mypy, ruff check and format clean.
- `gate.fish --fast` exit 0 (24 steps) before each commit, run by hand.
- `build_images.fish mosquitto` run for real; an unknown name exits 1. The no-argument path was run
  with `docker` replaced by a stub: it names all four services.
- No production source changed (`git diff 103248a HEAD` over `adapters/`, `feed_payload.py`,
  `normalize.py` and `__main__.py` is empty).
- After the runs: no test container, test network or test service process left.

## Shown failing

`test_service_integration.py`, one production line per scenario, each restored:

| Case | Line flipped | Red |
|---|---|---|
| one report, documented values | `normalize.py` `normalize_delay`: sign not flipped | `600 == -600` |
| startup output | `__main__.py`: `.lower()` removed from `test_environment` | `'False' == 'false'` |
| malformed messages | `feed_payload.py`: `raise` on a JSON decode error | no marker record, service exit code 1 |
| values the record cannot hold | `feed_payload.py`: upper bound of `operating_contractor_id` removed | no marker record, service exit code 1 |
| every copy recorded | `mqtt_feed.py`: a payload equal to the previous one not forwarded | `1 == 2` |

`test_check_image_digests.py`: the new case was run before `"mosquitto:dev"` was in
`FIRST_PARTY_TESTCONTAINERS` and failed with `mosquitto:dev has no @sha256 digest`.

The two exit-code-1 rows are the first run of those crashes against a real broker; 02-RESEARCH
Pitfall 9 had only inferred that the process dies.

## Deviations from Plan

**1. [Rule 1 - Bug] Ryuk never got the session's filter with the library as it is.**
- Found during: Task 1, checking that the approved Ryuk really reaps.
- Issue: a process that exited without cleanup left its container up, and Ryuk's log read
  `clients=0`. Spoken to directly, Ryuk 0.14.0 reset a connection made at once and answered `ACK`
  to the same line sent 2 s later. testcontainers 4.15.0 connects as soon as the container runs
  and reads no reply.
- Fix: `register_with_ryuk` in the tests' `conftest.py` connects until Ryuk answers `ACK`, holds
  the connection for the session, and fails the run if no answer comes.
- Verified: the same orphan probe then logged the filter and `removed containers=1`.
- The plan said to ask for 0.8.1 if the library cannot use 0.14.0. It was not asked: the protocol
  works and the fault is the library's timing. Whether 0.8.1 has the same race was not tried (it is
  not approved and was not pulled).
- No test holds this: the fixture's own `ACK` requirement is the runtime check. A test would have to
  kill a run and wait more than 10 s for the reaping, and removing the call would go unseen.
- Uses `Reaper`, which the library marks private; recheck on a version bump.
- Commit `ac83649`.

**2. Added to the plan's wording.** The generated case also draws the wire `dl`, so that the five
examples are not limited to the three possible copy counts. The README bullet saying no pytest
marker exists was removed rather than rewritten, because the service now follows the reference there.

## Not verified

- `gate.fish --full` as a whole, `--scan`, and the CI workflows. CI will pull Kafka, the registry and
  Ryuk on first use; nothing was run there.
- Readiness is reported once the broker answered the connect and the subscribe was sent, not once it
  was acknowledged. A message published in that window would be lost to a test. Not seen.
- No `/rushmore review`, `/review-tests` or `/review-comments` was run by this executor.

## Left for later

- VER-12 stays Pending in REQUIREMENTS.md: `requirements.ready-ids` reports it blocked by sibling
  plans that also carry it and have no SUMMARY yet.
- The Constitution does not yet name the `integration` marker or the two gate steps: plan 02-15
  (`rushmore update`) covers the integration command and gate steps.
- A single integration case needs `-m integration` beside its path or `-k`, since the default run
  deselects it.

## Known Stubs

None.

## Self-Check: PASSED

Both created files and this SUMMARY exist; `ac83649` and `5efd3f3` are ancestors of HEAD.

## Rushmore review warnings (open)

From `/rushmore review` over the phase diff (2026-12-04); not fixed. Line numbers are as reviewed.

- X-01: `wire_delay` names the unnormalized value (`services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_service_integration.py:188-193`); the term is `raw_delay_seconds`.
- EP-04: the Ryuk reset behaviour (`services/hfp-feed-ingest/src/hfp_feed_ingest/tests/conftest.py:63-68`) is "observed", with no re-checking test and not marked prose-only.
- EP-10: the Kafka and registry image references with digests are written again in `scripts/checks/schema-compat.compose.yaml:5` (and its registry image, 02-10), `services/hfp-feed-ingest/src/hfp_feed_ingest/tests/conftest.py:110,155` (02-09) and `services/console-server/src/test/java/dev/transitfeed/console/adapters/kafka/VehiclePositionConsumerIT.java:233,239` (02-03); no equality check was seen.
