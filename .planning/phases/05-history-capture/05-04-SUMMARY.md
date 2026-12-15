---
phase: 05-history-capture
plan: 04
subsystem: infra
tags: [mqtt, paho, kafka-headers, openfeature, ofrep, flipt, feature-flag, testcontainers]

requires:
  - phase: 05-history-capture
    provides: "05-01: approval of openfeature-sdk 0.11.0, openfeature-provider-ofrep 0.3.0 and Flipt v2.14.2"
provides:
  - "Kafka header feed_source (live or test) on every VehiclePosition and StopEvent record"
  - "The ingest switches between the test broker and HSL's broker on the flag live-feed, while running"
  - "Settings FLAG_SERVICE_URL, TEST_BROKER_HOST, TEST_BROKER_PORT; log event flag_unread"
  - "Test fixtures for a real Flipt (FlagServiceDriver) and a second Mosquitto"
affects: [05-05, 05-10, 05-14, 05-16]

actuals:
  tokens: 15482
  tasks: 3
  commits: 6
plan_head_before: 8d5ece047bea471e5c7fe8025a70541cecef070f
plan_head_after: 3174f6dc04f21afc7992bfa9e54e824ff6fea118

tech-stack:
  added: [openfeature-sdk 0.11.0, openfeature-provider-ofrep 0.3.0]
  patterns:
    - "The source of a record is bound to the MQTT client that received its message (functools.partial per client), never read from a setting at produce time"
    - "A failed flag read is told apart from a flag that is off by the SDK's error_code, and keeps the current broker"

key-files:
  created:
    - services/hfp-feed-ingest/src/hfp_feed_ingest/domain/feed_source.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/inbound/feed_flag.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/inbound/tests/test_feed_flag.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_feed_switch_integration.py
  modified:
    - services/hfp-feed-ingest/src/hfp_feed_ingest/__main__.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/settings.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/health.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/outbound/event_log.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/inbound/mqtt_feed.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/tests/conftest.py
    - services/hfp-feed-ingest/pyproject.toml
    - uv.lock
    - docs/rushmore/entity-router.md

key-decisions:
  - "The closed set is named FeedSourceEnum, and fetch_source, resolve_broker and apply_source replace the plan's read, broker_for and follow_source: the Entity Router's words take precedence over the plan's names"
  - "FeedFlagReader readies its provider with set_provider_and_wait, so the first read before the first connection does not depend on a background thread"
  - "The old MQTT client is stopped again each second until its thread ends; a feed thread that ends on its own ends the process"
  - "An empty FLAG_SERVICE_URL is refused at start, not read as a flag service"

requirements-completed: [SC-9]

coverage:
  - id: D1
    description: "Every VehiclePosition and StopEvent record carries the feed_source header of the broker that delivered it"
    requirement: SC-9
    verification:
      - kind: integration
        ref: "adapters/outbound/tests/test_event_log.py (position and stop-event record cases)"
        status: pass
      - kind: integration
        ref: "tests/test_service_integration.py#test_a_report_from_the_configured_broker_is_recorded_as_from_the_live_feed"
        status: pass
    human_judgment: false
  - id: D2
    description: "live-feed is read from a real Flipt through OpenFeature; a missing flag or a stopped Flipt gives no value"
    requirement: SC-9
    verification:
      - kind: integration
        ref: "adapters/inbound/tests/test_feed_flag.py (4 cases)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The running ingest switches brokers both ways, starts on the live broker when the flag is on, keeps its broker when Flipt is stopped and logs flag_unread once, and exits 0 on SIGTERM"
    requirement: SC-9
    verification:
      - kind: integration
        ref: "tests/test_feed_switch_integration.py (7 cases, two Mosquitto containers; no run against HSL's broker)"
        status: pass
    human_judgment: false
  - id: D4
    description: "HealthState applies the idle rule of the broker being read and restarts the quiet time at a change"
    verification:
      - kind: unit
        ref: "tests/test_health.py#TestHealthStateSourceRule (3 cases)"
        status: pass
    human_judgment: false
  - id: D5
    description: "__main__ passes each source to HealthState, so liveness follows the broker in the running service"
    verification: []
    human_judgment: true
    rationale: "No test holds this one call: it would take a quiet run past the 120 s liveness timeout. Read in __main__.start_feed."

duration: 40min
completed: 2026-12-14
status: complete
---

# Phase 5 Plan 4: The live-feed switch in the ingest Summary

**The ingest now moves between the test broker and HSL's broker on the Flipt flag `live-feed` while running, and each record says which broker delivered it in the Kafka header `feed_source`.**

## Performance

- **Duration:** about 40 min
- **Started:** 2026-12-13T23:31:19Z
- **Completed:** 2026-12-14T00:11Z
- **Tasks:** 3
- **Files changed:** 21 (from `git diff --stat` over the six commits)

## Accomplishments

- `feed_source` (`live` or `test`) is written per MQTT client, with no Avro change.
- `FeedFlagReader` reads the flag over OFREP and answers no value on any SDK error code.
- The switch works both ways against a real Flipt and two Mosquitto brokers. With `FLAG_SERVICE_URL` unset, `TEST_ENVIRONMENT` alone picks the broker.
- Nothing changes on nonprod yet: no overlay sets `FLAG_SERVICE_URL` until plan 05-05.

## Task Commits

1. **Task 1 (tracer): the feed_source header** - `5d99f86` (test), `3bee8ec` (feat)
2. **Task 2: FeedFlagReader** - `8a12a45` (test), `aa67144` (feat)
3. **Task 3: the switch** - `e017356` (test), `3174f6d` (feat)

## TDD record

Each RED run was recorded as JUnit XML and classified by `gsd-tools check tdd-red-evidence` as `RED_EVIDENCE_OK`. The records are in the gitignored `.gsd/tdd-evidence/05-04/`.

- **Task 1 RED:** 4 cases failed on the missing header (`headers == {}` or `None`), 24 passed. No fixture or collection error. GREEN: 28 passed, and the tracer's verify command passed again after the commit.
- **Task 2 RED:** the two value cases (`on`, `off`) failed against a scaffold answering `None`. The missing-flag and stopped-service cases passed against it, so they were also run with the `error_code` check removed: both failed.
- **Task 3 RED:** against the single-consumer `__main__`, 4 switch cases failed with "no record of a report published to the live broker" and 2 passed (both only need the test broker). 2 of the 3 `HealthState` cases failed. GREEN: all passed.
- **Breakages checked after GREEN:** old client left running (the "no longer read" case failed), `flag_unread` logged on every read (3 lines, expected 1), quiet time not restarted (the third `HealthState` case failed), SIGTERM handler doing nothing (the status case failed).

## Verification

| Check | Result |
| --- | --- |
| `uv --directory services/hfp-feed-ingest run pytest` | 317 passed |
| `... run pytest -m integration` | 40 passed; after it only a whitespace reformat of the switch test, whose 7 cases passed again |
| `mise run gate:fast` | passed (it failed once on a long line in the switch test, fixed by `ruff format`) |
| `lint-imports` | 6 contracts kept |
| `uv lock --check` | exit 0; the four file hashes equal those of the 05-01 evidence table |
| `rg -n 'openfeature' pyproject.toml` | exactly the two pinned lines |
| `rg -n 'TEST_BROKER = ' settings.py` | no match |
| `test_startup_output_says_the_service_is_not_in_a_test_environment` | passed unchanged |
| Image built from the service's Dockerfile | `hfp_feed_ingest.__main__` imports on Python 3.13.18; image removed |

Not run: `gate:full`, `gate:scan` (so no OSV or Trivy scan of the two new packages in this plan; 05-01 recorded 0 findings on 2026-12-12), browser specs (console and deploy unchanged), anything on nonprod. The tests ran on the workspace's existing Python 3.14 virtualenv. No review skill was run here; the phase's code reviewer and verification step own them.

## Deviations from Plan

### Auto-fixed Issues

**1. [CLAUDE.md] Names follow the Entity Router**
- **Found during:** Tasks 1 to 3
- **Issue:** the Constitution makes the Router's words binding: a Python closed set ends in `Enum`, and a function starts with a listed verb.
- **Fix:** `FeedSourceEnum` (plan: `FeedSource`), `fetch_source` (`read`), `resolve_broker` (`broker_for`), `apply_source` (`follow_source`). `FeedFlagReader` keeps its name, and `Reader` is added to the Python role words, as the Constitution's "How to Maintain" says.
- **Effect:** the artifact check `contains: "class FeedSource"` still matches as a substring. `rg` for `FeedSource`, `broker_for` and `follow_source` over plans 05-05 to 05-18 found no use.
- **Committed in:** `5d99f86`, `aa67144`, `e017356`, `3174f6d`

**2. [Rule 1 - Bug] `set_provider_and_wait` instead of `set_provider`**
- **Found during:** Task 2
- **Issue:** in openfeature-sdk 0.11.0 `set_provider` initialises on a thread, and a read before it finishes answers `PROVIDER_NOT_READY`. That would start a deploy with the flag on against the test broker. Found by reading the SDK source; the failure was not reproduced.
- **Committed in:** `aa67144`

**3. [Rule 2 - Missing critical] Stopping and supervising the feed thread**
- **Found during:** Task 3
- **Issue:** `connect` inside paho can overwrite a `disconnect` made from another thread, and an exception in the feed's thread would leave the process up with no consumer.
- **Fix:** `stop_feed` repeats `stop()` until the thread ends; the loop raises if the thread ended on its own.
- **Not tested:** neither path has a case that forces it.
- **Committed in:** `3174f6d`

**4. [Rule 2 - Missing critical] The quiet time restarts at a change of source**
- **Issue:** a long quiet test broker followed by a change to the live rule could fail the liveness probe before the first connection.
- **Committed in:** `3174f6d`, held by a unit case

**5. [Rule 3 - Blocking] Files outside `files_modified`**
- `test_mqtt_feed.py` (the consumer takes a `BrokerSettings`), `test_ingest_properties.py` (`send` needs a source), `adapters/inbound/tests/conftest.py` (re-exports the Flipt fixture), `docs/rushmore/entity-router.md`.

**6. Additions beyond the plan's text**
- A SIGTERM case, stop-event header assertions in the service test, the `Settings.start_source` property, and `flag_service_url` typed non-empty.

**Total deviations:** 6 (1 naming by project rule, 1 bug, 2 missing critical, 1 blocking, 1 small additions).
**Impact on plan:** the behaviour is the plan's; four names differ from it.

## Issues Encountered

- A `uv sync` run for the ingest alone removed the other workspace packages from the shared `.venv`. `uv sync --all-packages` restored them; a dry run then reported no changes.

## Left open for review

- `openfeature` is not in the import contract "the core imports no transport library". Adding it was tried and taken out, because it makes the plan's `rg 'openfeature'` acceptance line count three.
- X-06: the older flat test files this plan touched were not regrouped (`test_health.py`, `test_settings.py`, `test_event_log.py`, `test_service_integration.py`, `test_ingest_properties.py`, `test_mqtt_feed.py`).
- The ingest README and the nonprod documents still say nonprod is always in test mode. That stays true until 05-05; plan 05-16 rewrites them.

## User Setup Required

None.

## Next Phase Readiness

05-05 can deploy Flipt and set `FLAG_SERVICE_URL=http://flipt:8080`. The flag key is `live-feed` (boolean). `broker_selected` keeps the field order `host`, `port`, `test_environment`, and each switch adds a line, so `deploy.fish` must read the newest one.

---
*Phase: 05-history-capture*
*Completed: 2026-12-14*

## Self-Check: PASSED

The four created files exist and the six task commits are ancestors of HEAD.

## Review warnings

Traced to this plan by `git blame` on the lines `05-REVIEW.md` names; the text of each is there.

- WR-01: open
- WR-10: open
- WR-12: open
- WR-13: open
- WR-14: open
- WR-15: open
- WR-21: open
