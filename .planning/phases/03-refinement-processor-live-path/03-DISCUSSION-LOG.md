# Phase 3: Refinement processor, live path - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md; this log preserves the alternatives considered.

**Date:** 2026-12-05
**Phase:** 3-refinement-processor-live-path
**Areas discussed:** What "clean" means; Clean event log; PySpark spike pass bar; Refactor standard

| Area | Question | Options (chosen in bold) |
|---|---|---|
| Clean | Which jumps are removed | **against last kept** / single stray points / keep and flag |
| Clean | Report not newer than last kept | **drop** / drop copies only |
| Clean | Stale-repeat suppression | stays in browser (recommended) / **moves to processor** |
| Clean | Future event time | **processor caps** / processor drops / leave in consumers |
| Clean | Browser gap and jump handling | **gap break only** / keep speed break too |
| Log | Name and shape | **own schema** / shared schema |
| Log | Retention | **1 hour** / 2 days |
| Log | Dropped reports | **count by reason** / also a topic |
| Log | Added delay | **keep 5 s** / relax to 10 s |
| Spike | Memory | **1.5 GB** / 2 GB |
| Spike | Load | **1.5x average** / live feed |
| Spike | On miss | stop and ask (recommended) / **tune, continue within 2 GB and 10 s** |
| Spike | Where | **in cluster** / on host |
| Refactor | Foldering by kind | **kind folders for enum, record, exception** / folder per kind / enums and records only |
| Refactor | Python | **suffixes and layer folders** / full Java standard / Java only |
| Refactor | Processor layout | **hexagonal** / pipes and filters |
| Refactor | PySpark in core | **DataFrame operations** / plain Python rules |
| Todos | Fold | **health wait** / plus recovery fixes / none |

**Notes:** All of area 2 and the last refactor questions were answered "use best judgment". The user asked what
`RecentPositions` is, how `domain`, `application` and `config` differ, and about role-suffix naming; they chose
`RecentPositionsBuffer` over `...Projection` and agreed the proposed class renames.

## Claude's Discretion

See CONTEXT.md.

## Deferred Ideas

Stereotype names in rushmore (todo filed in `custom-ai-skills`).
