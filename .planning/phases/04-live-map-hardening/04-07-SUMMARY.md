---
phase: 04-live-map-hardening
plan: 07
subsystem: refinement-processor
tags: [python, pyspark, import-linter, hexagonal, inbound-outbound]

requires:
  - phase: 04-live-map-hardening (plan 03)
    provides: "the inbound and outbound shape, the direction contracts and the Constitution's layering rule"
  - phase: 04-live-map-hardening (plan 05)
    provides: "no code; ordering only, so two container-based suites do not run at once"
provides:
  - "refinement_processor/adapters/inbound/ (kafka_stream reader, confluent_avro decoder, schema_registry, spark_session)"
  - "refinement_processor/adapters/outbound/ (kafka_stream writer, confluent_avro encoder, drop_metrics, health_server)"
  - "refinement_processor/application/ports/inbound.py (ReadPositions) and ports/outbound.py (WritePositions)"
  - "two import-linter contracts that keep the processor's inbound and outbound adapters apart"
affects: [04-18]

actuals:
  tokens: 10869
  tasks: 2
  commits: 2
plan_head_before: dbb17974051d9a45ed3a453806345de9cdd7e523
plan_head_after: bf8d8e8701cfa6920112e880a521cd6f243c182a

tech-stack:
  added: []
  patterns:
    - "Both Python services keep adapters and ports by data direction"

key-files:
  created:
    - services/refinement-processor/src/refinement_processor/adapters/outbound/kafka_stream.py
    - services/refinement-processor/src/refinement_processor/adapters/outbound/confluent_avro.py
    - services/refinement-processor/src/refinement_processor/application/ports/outbound.py
  modified:
    - services/refinement-processor/pyproject.toml
    - services/refinement-processor/src/refinement_processor/__main__.py
    - services/refinement-processor/README.md
    - docs/engineering-practices/CONSTITUTION.md
    - docs/rushmore/entity-router-polyglot.md

key-decisions:
  - "spark_session is inbound: it moves no data, but the session is first opened to read the raw stream and the writer is handed the frame it writes"
  - "_header and MAGIC_BYTE have one copy in each confluent_avro adapter, because the adapters may not import each other and the helper is two lines"
  - "application/ imports PySpark deliberately: the use case builds the DataFrame query (D-14)"

patterns-established:
  - "A new adapter or port of the processor goes on the side its data moves"

requirements-completed: [ING-02]

coverage:
  - id: D1
    description: "The processor's adapters and ports are split by data direction, two-way modules included, with behaviour unchanged"
    verification:
      - kind: unit
        ref: "uv --directory services/refinement-processor run pytest (73 passed before and after)"
        status: pass
      - kind: integration
        ref: "uv --directory services/refinement-processor run pytest -m integration (10 passed against the rebuilt image)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The import contracts name the new modules and refuse an import across directions"
    verification:
      - kind: other
        ref: "lint-imports: 5 kept on the clean tree, 2 broken for each of two planted imports"
        status: pass
    human_judgment: false
  - id: D3
    description: "The processor README and the Constitution describe the layout and the deliberate PySpark import"
    verification:
      - kind: other
        ref: "grep: 0 hits of the old Constitution sentence, 1 of adapters/outbound in the README; rg finds no old flat path in services, docs, scripts or deploy"
        status: pass
    human_judgment: true
    rationale: "A search finds old paths; whether the new prose says the right thing is for a reader"

duration: 9min
completed: 2026-12-07
status: complete
---

# Phase 4 Plan 07: Processor inbound and outbound layout Summary

**`refinement-processor`'s adapters and ports now sit by data direction, its two two-way modules are split, and the rebuilt image passes the 10 integration cases with no expected value changed.**

## Performance

- **Duration:** about 9 min
- **Started:** 2026-12-07T21:18:58Z
- **Completed:** 2026-12-07T21:28:07Z (last task commit)
- **Tasks:** 2
- **Files in the diff:** 21

## Accomplishments

- `kafka_stream` is a reader in `adapters/inbound/` and a writer in `adapters/outbound/`; `confluent_avro` is a decoder and an encoder the same way. `schema_registry` and `spark_session` are inbound, `drop_metrics` and `health_server` outbound.
- `application/ports.py` is gone: `ReadPositions` is in `ports/inbound.py`, `WritePositions` in `ports/outbound.py`.
- The unit suite passed 73 cases with 10 deselected, both before and after the move.
- The image was rebuilt (`build_images.fish refinement-processor`), and the 10 integration cases passed against it in 208 s. No integration test imports a moved module, so none changed.
- `mypy` and `gate.fish --fast` passed, including `sql-strings` and `import-linter-refinement-processor`.

## Contracts proven both ways

Planted `import refinement_processor.adapters.outbound.kafka_stream` in `adapters/inbound/kafka_stream.py`:

```text
adapters are independent BROKEN
inbound adapters import no outbound adapter BROKEN
outbound adapters import no inbound adapter KEPT
Contracts: 3 kept, 2 broken.
```

Planted `import refinement_processor.adapters.inbound.kafka_stream` in `adapters/outbound/kafka_stream.py`:

```text
adapters are independent BROKEN
inbound adapters import no outbound adapter KEPT
outbound adapters import no inbound adapter BROKEN
Contracts: 3 kept, 2 broken.
```

Both plants removed:

```text
Contracts: 5 kept, 0 broken.
```

The contracts see static imports only.

## Task Commits

1. **Task 1: adapters and ports split by direction, contracts follow** - `2a7273b` (refactor)
2. **Task 2: README and Constitution describe the layout and the PySpark import** - `bf8d8e8` (docs)

## Decisions Made

See `key-decisions`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] Two rows still gave the direction contracts to the ingest only**
- **Found during:** Task 2
- **Issue:** The "Python adapter module" row of the Constitution and of `docs/rushmore/entity-router-polyglot.md` said the two direction contracts were `hfp-feed-ingest`'s. The router was not in the plan's file list.
- **Fix:** Both rows now say each service has them.
- **Verification:** Prettier reformatted both files; `gate.fish --fast` passed.
- **Committed in:** `bf8d8e8`

### Departure from a plan instruction

**2. The integration suite ran under the plan's 3,000 MB line**
- **Found during:** Task 2
- **Issue:** 1,949 MB were available at the start and swap was full. The largest holders seen in `ps` included the paused cluster's processes.
- **What was done:** Ran it anyway, as plans 05 and 06 did, and left the cluster paused. All 10 cases passed. The lowest of 44 readings taken every 5 s was 692 MB available.

---

**Total deviations:** 1 auto-fixed (1 missing critical), 1 departure
**Impact on plan:** Documentation only for the fix. A passing run says the suite fits in this memory today, not that it will again.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Both Python services now follow D-14, with no two-way adapter module left in either.
- `ING-02` is in the frontmatter because the plan declares it; a move does not deliver it. `requirements.ready-ids` reports it blocked by sibling plans, so it was not marked.
- The cluster was not redeployed: it still runs the processor image from before this plan. `refinement-processor:dev` on the host is the new one.
- The preset files the Constitution cites have moved in `custom-ai-skills`; logged in `deferred-items.md`.

## Self-Check: PASSED

The new `inbound`, `outbound` and `ports` packages exist, commits `2a7273b` and `bf8d8e8` are in HEAD, `lint-imports` reports 5 kept and 0 broken, `mypy` is clean and the unit suite passes (73).

---
*Phase: 04-live-map-hardening*
*Completed: 2026-12-07*
