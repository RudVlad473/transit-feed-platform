# Requirements

No document in the ingest set is classified PRD (the 28 classified documents are 21 ADR, 4 SPEC and 3 DOC), so no `REQ-{slug}` entries were extracted. Nothing was inferred or invented to fill this file.

Where the ingested sources state acceptance criteria and obligations, they are recorded as constraints or context, not requirements:
- Acceptance tests for the first path and for Release 1: constraints.md, entry "Prototype: acceptance tests" (source: /home/andre/dev/transit-feed-platform/docs/architecture/hsl-event-platform-prototype.md).
- Flow Spine stages, cross-cutting obligations and the 5C catch-all: constraints.md, entries sourced from /home/andre/dev/transit-feed-platform/docs/architecture/HIGH-LEVEL-ARCHITECTURE.md.
- Checkable engineering rules: context.md, topic "Engineering conventions" (source: /home/andre/dev/transit-feed-platform/CONVENTIONS.md).
- The glossary of ubiquitous language: context.md, topic "Domain language".

Requirement derivation from these sources is left to `gsd-roadmapper`.
