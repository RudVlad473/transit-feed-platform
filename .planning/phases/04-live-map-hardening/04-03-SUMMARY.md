---
phase: 04-live-map-hardening
plan: 03
subsystem: ingest
tags: [python, import-linter, hexagonal, inbound-outbound]

requires:
  - phase: 04-live-map-hardening (plan 01)
    provides: "no code; ordering only, both plans edit the Constitution"
provides:
  - "hfp_feed_ingest/adapters/inbound/ (mqtt_feed) and adapters/outbound/ (event_log, health_server)"
  - "hfp_feed_ingest/application/ports/inbound.py (Clock) and ports/outbound.py (Send)"
  - "two import-linter contracts that keep inbound and outbound adapters apart"
affects: [04-05, 04-07, 04-08, 04-20]

actuals:
  tokens: 11237
  tasks: 2
  commits: 2
plan_head_before: eb76c5ec572ade14556d44266e83e2c752cb1e2d
plan_head_after: a5310c9938e9d2b5bd941693de3edd5ee68e3f18

tech-stack:
  added: []
  patterns:
    - "Python adapters and ports sit by data direction: adapters/inbound, adapters/outbound, ports/inbound.py, ports/outbound.py"

key-files:
  created:
    - services/hfp-feed-ingest/src/hfp_feed_ingest/application/ports/inbound.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/application/ports/outbound.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/inbound/mqtt_feed.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/outbound/event_log.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/outbound/health_server.py
  modified:
    - services/hfp-feed-ingest/pyproject.toml
    - services/hfp-feed-ingest/README.md
    - scripts/checks/check_event_log_registry.py
    - docs/engineering-practices/CONSTITUTION.md
    - docs/rushmore/entity-router-polyglot.md

key-decisions:
  - "health_server is outbound: it reports the process's health and nothing it receives enters the core"
  - "ports/__init__.py is empty, no re-export, so each import names the direction"

patterns-established:
  - "A new adapter or port goes on the side its data moves: new outbound code of plans 05, 08 and 20 goes in ports/outbound.py and adapters/outbound/"

requirements-completed: [ING-02, ING-04]

coverage:
  - id: D1
    description: "The ingest's adapters and ports are split into inbound and outbound, with behaviour unchanged"
    verification:
      - kind: unit
        ref: "uv --directory services/hfp-feed-ingest run pytest (254 passed before and after)"
        status: pass
      - kind: integration
        ref: "uv --directory services/hfp-feed-ingest run pytest -m integration (5 passed)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The import contracts name the new modules and refuse an import across directions"
    verification:
      - kind: other
        ref: "lint-imports: 6 kept on the clean tree, 2 broken for each of two planted imports"
        status: pass
    human_judgment: false
  - id: D3
    description: "The ingest README and the Constitution describe the inbound and outbound layout"
    verification:
      - kind: other
        ref: "rg for the old flat paths over docs, the service and scripts: one historical spike note"
        status: pass
    human_judgment: true
    rationale: "A search finds old paths; whether the new prose says the right thing is for a reader"

duration: 4min
completed: 2026-12-07
status: complete
---

# Phase 4 Plan 03: Ingest inbound and outbound layout Summary

**`hfp-feed-ingest`'s adapters and ports now sit by data direction, with two new import contracts that were seen failing on a planted import in each direction.**

## Performance

- **Duration:** about 4 min after reading
- **Started:** 2026-12-07T20:32:10Z
- **Completed:** 2026-12-07T20:35:55Z (last task commit)
- **Tasks:** 2
- **Files in the diff:** 23

## Accomplishments

- `mqtt_feed` is in `adapters/inbound/`; `event_log` and `health_server` are in `adapters/outbound/`. None of the three holds both directions, so no module was split.
- `application/ports.py` is gone: `Clock` is in `ports/inbound.py`, `Send` in `ports/outbound.py`. The core folder is still `application`.
- The `--ingest-record` default of `check_event_log_registry.py` moved with the producer, in the same commit.
- The unit suite collected 254 of 259 cases (5 deselected) both before and after the move, and all 254 passed. No expected value changed.
- The integration suite passed (5 cases) against containers it starts itself. `gate.fish --fast` passed.

## Contracts proven both ways

Planted `import hfp_feed_ingest.adapters.outbound.event_log` in `adapters/inbound/mqtt_feed.py`:

```text
adapters are independent BROKEN
inbound adapters import no outbound adapter BROKEN
outbound adapters import no inbound adapter KEPT
Contracts: 4 kept, 2 broken.
```

Planted `import hfp_feed_ingest.adapters.inbound.mqtt_feed` in `adapters/outbound/event_log.py`:

```text
adapters are independent BROKEN
inbound adapters import no outbound adapter KEPT
outbound adapters import no inbound adapter BROKEN
Contracts: 4 kept, 2 broken.
```

Both plants removed:

```text
Contracts: 6 kept, 0 broken.
```

The contracts see static imports only.

## Task Commits

1. **Task 1: adapters and ports split by direction, contracts follow** - `d96d30c` (refactor)
2. **Task 2: README and Constitution describe the layout** - `a5310c9` (docs)

## Decisions Made

See `key-decisions`. Otherwise the plan was followed.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] The entity router still named the old paths**
- **Found during:** Task 2
- **Issue:** `docs/rushmore/entity-router-polyglot.md`, the source of the Constitution's entity tables, named `application/ports.py` and `adapters/<snake_case>.py`. It was not in the plan's file list.
- **Fix:** Updated its "Python port" and "Python adapter module" rows to match the Constitution.
- **Files modified:** docs/rushmore/entity-router-polyglot.md
- **Verification:** Prettier check passed before the edit; the file was reformatted with it afterwards.
- **Committed in:** `a5310c9`

---

**Total deviations:** 1 auto-fixed (1 missing critical)
**Impact on plan:** Documentation only.

`test_health.py` and `test_service_integration.py` are in the plan's file list but import no moved module, so neither changed.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- **`refinement-processor` does not follow the layout the Constitution now states until plan 07 moves it.** The two direction contracts exist only in `hfp-feed-ingest`, and the Constitution says so.
- ING-02 and ING-04 are copied into the frontmatter because the plan declares them; a move delivers neither. Later plans that declare them do the work.
- No image was built and nothing was deployed: the integration suite runs the service as a local process, not from the `hfp-feed-ingest` image.
- `docs/spikes/C-019-partitions-and-retention.md` still names `adapters/event_log.py`; it is a historical record and stays, as the plan says.

## Self-Check: PASSED

The 12 files of the new `inbound`, `outbound` and `ports` packages exist, commits `d96d30c` and `a5310c9` are in HEAD, `lint-imports` reports 6 kept and 0 broken, and the unit suite passes (254).

---
*Phase: 04-live-map-hardening*
*Completed: 2026-12-07*
