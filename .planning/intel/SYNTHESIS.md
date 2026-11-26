# Synthesis summary

MODE: new. Entry point for `gsd-roadmapper`. Conflict detail: /home/andre/dev/transit-feed-platform/.planning/INGEST-CONFLICTS.md. This is a re-run; every file below was written whole.

After the run, the two Quint specs `stream-cleaner.qnt` and `live-view.qnt` were removed from the project at the user's request, and so were their entries here: the SPEC count is 2 (not 4), constraints.md holds 16 entries (not 18), and the model sections and classifier files are gone. `INGEST-CONFLICTS.md` still describes them in its INFO entries as a record of the run.

## Documents (28)
- ADR: 21 (17 tech, 4 domain), all locked
- SPEC: 2 (HIGH-LEVEL-ARCHITECTURE.md, hsl-event-platform-prototype.md)
- DOC: 3 (docs/stack/CONVENTIONS.md, docs/stack/DEFAULTS.md, CONTEXT.md)
- PRD: 0
- UNKNOWN: 0

Classification files were keyed by `source_path`; the `-nohash` and `-unhashed` file-name suffixes were ignored. All 28 have confidence high and a manifest override.
Not ingested: /home/andre/dev/transit-feed-platform/docs/architecture/hsl-event-platform.md (excluded by design, not read). Present in the repository but not in the manifest and not read: docs/stack/SPIKES.md, docs/stack/TRIAGE.md, docs/stack/PROPOSITIONS.md, docs/stack/DEFERRED.md and docs/spec/COVERAGE.md.

## Precedence (manifest, lower wins; overrides the ADR > SPEC > PRD > DOC type order)
- 0 to 16: tech ADR 0001 to 0017 in number order
- 20, 21, 22, 23: domain ADR 0001, 0002, 0003, 0004
- 30: HIGH-LEVEL-ARCHITECTURE.md
- 35: hsl-event-platform-prototype.md
- 40: docs/stack/CONVENTIONS.md
- 50: docs/stack/DEFAULTS.md
- 60: CONTEXT.md

## Decisions: 21 entries, 21 locked
File: /home/andre/dev/transit-feed-platform/.planning/intel/decisions.md
- Tech (17): ADR-tech-0001 Kafka 4.3.2 KRaft event log; 0002 Avro with Confluent Schema Registry; 0003 Kafka Streams (Java) live processor; 0004 PySpark 4.1.3 with Iceberg 1.12.0 historical writer; 0005 SeaweedFS with built-in Iceberg REST catalog; 0006 dbt Core 1.x with dbt-duckdb 1.11.1; 0007 PostgreSQL 18.7 marts store; 0008 Airflow 3.4.0 LocalExecutor; 0009 Spring Boot 4.2.0 MVC with SseEmitter; 0010 React with react-map-gl 8.1.3, MapLibre, deck.gl; 0011 OpenFreeMap tiles; 0012 k3d cluster; 0013 Strimzi 1.3.1 single dual-role node; 0014 GlobalKTables over compacted topics; 0015 versioned Parquet timetable path; 0016 Bucket4j in an own servlet filter; 0017 provider-driven boundary contract tests.
- Domain (4): ADR-domain-0001 Vehicle is owning Operator plus vehicle number; 0002 only Position reports, Arrivals and Departures enter; 0003 normalize at the bridge; 0004 Drill lane cannot reach the Live lane.
- Tagged Release 2 in their own Status line: tech 0004, 0005, 0006, 0007, 0008, 0015.

## Requirements: 0
File: /home/andre/dev/transit-feed-platform/.planning/intel/requirements.md. No PRD in the set. Acceptance tests and obligations are in constraints.md and context.md.

## Constraints: 16 entries
File: /home/andre/dev/transit-feed-platform/.planning/intel/constraints.md
- api-contract: 1 (HLA boundaries, the three boundary-spanning contracts)
- schema: 2 (HLA identity rules; prototype one-way doors)
- protocol: 3 (HLA Live path stages 1 to 9; HLA Historical path stages 10 to 14 with scheduled jobs and capability surfaces; prototype thin path)
- nfr: 10 (HLA archetypes and budget notes; State and Movement; Trust and Secrets; Concurrency and Failure; Correctness; Observability and Interaction; Compliance and Budget; Dev-process; 5C catch-all; prototype acceptance tests). Archetypes, Correctness, Dev-process and acceptance tests are typed nfr only because no other allowed type fits; the entries say so.

## Context topics: 9
File: /home/andre/dev/transit-feed-platform/.planning/intel/context.md
1 Domain language (CONTEXT.md, whole file); 2 to 4 Engineering conventions (docs/stack/CONVENTIONS.md, whole file in three topics); 5 Two-way defaults (docs/stack/DEFAULTS.md, whole file); 6 Architecture scope notes (Deferred, Known Constraints, Out of Scope); 7 Open questions and unverified assumptions (HLA Open Questions and Provenance); 8 Prototype recommendation, outcome and deferrals; 9 Prototype open questions and known constraints.

## Conflicts
- Blockers: 0
- Competing variants: 0 (no PRDs)
- Warnings: 0
- INFO: 15. Four are auto-resolutions or "if read as a contradiction" resolutions by precedence (MinIO and catalog; vehicle key; PostgreSQL version; two stream engines). Eleven are notes: all 21 ADRs locked; Python pins stricter in DOCs than in the architecture; rate-limit scope wider in CONVENTIONS than in the ADR; Kafka 4.3.2 pin lists a Python service; message-outcome list wording; ADR number collision; mutual reference between tech 0009 and 0016; references to files outside the set; missing `inv_partition`; model stand-ins and assumptions; no PRDs.
- Decision for the orchestrator: the mutual reference between tech ADR 0009 and 0016 is a cycle only on a strict textual reading, and I did not block on it (reasoning in the report).

## Caveats on this synthesis (what was not verified or is imperfect)
- Verbatim: every line between DATA markers in decisions.md, constraints.md and context.md was checked by a read-only line match against the concatenated source files (every fenced line equals a non-blank source line; 0 mismatches over 147, 249 and 266 fenced lines). That check proves each line is a real source line. It does not prove the lines sit in source order or are contiguous; I wrote them in order, but did not machine-check order. Blank lines are not reproduced.
- Omitted, not condensed: in decisions.md the Decision Drivers, Pros and Cons, rejected options and Sources of each tech ADR are not copied; only the title, Status line, any ABSENCE, ASVS, WCAG or TEST-LAYER marker, the chosen-option line and the Consequences bullets are. In constraints.md and context.md, source sections not listed in an entry's note are not copied. Not extracted anywhere: HIGH-LEVEL-ARCHITECTURE.md How to Verify and Domain Coverage; hsl-event-platform-prototype.md Matrix and Provenance (the scoring behind the `tracer-bullet` pick).
- Not the source's words: the `scope:` lines in decisions.md (classifier output), entry titles, `type:` values, the introductions and the `note:` lines. Nothing inside a DATA fence is condensed or paraphrased.
- Nothing was checked against the outside world (versions, release dates, URLs cited in the ADRs). Facts in the ADRs and specs are as those documents state them. I did not run `botec.py`, `scripts/sample_hfp.py`, Quint or Apalache.
- The prototype's scores and its choice of `tracer-bullet` are the source's: the source records that the user chose `tracer-bullet` over a higher-ranked option and that one score was changed afterwards to match, and calls that a judgment, not a finding (context.md, topic 9).

## Files
- /home/andre/dev/transit-feed-platform/.planning/intel/decisions.md
- /home/andre/dev/transit-feed-platform/.planning/intel/requirements.md
- /home/andre/dev/transit-feed-platform/.planning/intel/constraints.md
- /home/andre/dev/transit-feed-platform/.planning/intel/context.md
- /home/andre/dev/transit-feed-platform/.planning/INGEST-CONFLICTS.md
