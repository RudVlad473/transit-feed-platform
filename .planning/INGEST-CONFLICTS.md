## Conflict Detection Report

Record of the ingest run of 2026-11-24. The two Quint specs it names (`docs/spec/stream-cleaner.qnt`, `docs/spec/live-view.qnt`) were removed from the project afterwards at the user's request, so the INFO entries about them are historical.

### BLOCKERS (0)

None. Checks run, with what each covered:
- LOCKED-vs-LOCKED ADR contradiction: all 21 ADRs (17 in /home/andre/dev/transit-feed-platform/docs/adr/tech/, 4 in /home/andre/dev/transit-feed-platform/docs/adr/domain/) are locked. I read all 21 in full and compared them on shared scope (event log and Kafka version, Kafka client pins, schema registry and Drill subject, object store and catalog, timetable path, marts store, gateway and rate limiting, Vehicle key). No two contradict.
- UNKNOWN low-confidence classification: 0 of 28. All 28 are confidence high with a manifest override.
- Cross-reference cycles: 0 in the graph built from the classifiers' cross_refs. One mutual textual reference exists outside that graph, see the INFO entry on ADR 0009 and 0016.
- Merge-mode checks (ingest decision against an existing locked CONTEXT.md decision): not applicable, MODE is new and EXISTING_CONTEXT is empty.

### WARNINGS (0)

None. There are no PRDs in the set, so no competing acceptance variants are possible. The earlier warning about domain ADRs 0002, 0003 and 0004 having no Status line no longer applies: each now reads "Status: accepted 2026-11-23." (checked in the files, and the classifiers set locked true).

### INFO (15)

[INFO] All 21 ADRs are locked
  Found: every ADR file carries a Status line beginning "accepted 2026-11-23", and every classification has locked true. Tech ADRs 0004, 0005, 0006, 0007, 0008 and 0015 also say "Release 2" in their Status line.
  Note: the ADR set is therefore fully protected. A later ADR that contradicts one of them is a BLOCKER, not an auto-resolution. Source: /home/andre/dev/transit-feed-platform/docs/adr/domain/0002-only-position-arrival-departure-are-in-scope.md, /home/andre/dev/transit-feed-platform/docs/adr/domain/0003-normalize-at-the-bridge.md, /home/andre/dev/transit-feed-platform/docs/adr/domain/0004-drills-run-in-an-isolated-lane.md and the other 18.

[INFO] Auto-resolved: ADR over SPEC on the object store and Iceberg catalog
  Found: /home/andre/dev/transit-feed-platform/docs/architecture/hsl-event-platform-prototype.md (SPEC, manifest precedence 35) lists "MinIO" among the historical-path components and in its Release 1 memory note, and under Deferred leaves "the choice of Iceberg catalog product" to a spike.
  Note: /home/andre/dev/transit-feed-platform/docs/adr/tech/0005-object-store-and-catalog-seaweedfs.md (locked, precedence 4) chose SeaweedFS with its built-in Iceberg REST catalog and rejected MinIO (the ADR says it was archived 2026-04-25). ADR wins. The ADR keeps the catalog choice conditional on spike C-021, with SeaweedFS storage plus Lakekeeper as the stated fallback.

[INFO] Auto-resolved: ADR over SPEC on the vehicle key
  Found: /home/andre/dev/transit-feed-platform/docs/architecture/hsl-event-platform-prototype.md (One-Way Doors and Open Questions) says the spec "has not decided which one is the key" (`operator_id` or `oper`).
  Note: /home/andre/dev/transit-feed-platform/docs/adr/domain/0001-vehicle-identity-is-owner-plus-number.md (locked, precedence 20) and /home/andre/dev/transit-feed-platform/docs/adr/tech/0001-event-log-kafka.md (locked, precedence 0) settle it: the topic's `operator_id` plus `vehicle_number`, never the payload's `oper`. ADR wins. /home/andre/dev/transit-feed-platform/docs/architecture/HIGH-LEVEL-ARCHITECTURE.md already says the key is settled and that its own Duplicate counts were taken on `oper` and must be re-counted on `operator_id`.

[INFO] Auto-resolved if read as a contradiction: ADR over DOC on the PostgreSQL version
  Found: /home/andre/dev/transit-feed-platform/CONVENTIONS.md (DOC, precedence 40) says "PostgreSQL runs 18.7 or later".
  Note: /home/andre/dev/transit-feed-platform/docs/adr/tech/0007-marts-store-postgresql.md (locked, precedence 6) chose 18.7 over 19.0 and names PostgreSQL 19.1 or later as an unwind trigger, not as an accepted target. The convention reads as a floor and the ADR as the choice, so they need not conflict. If they do, the ADR wins: 18.7 is the pin and a 19.x move goes back through the ADR.

[INFO] Auto-resolved if read as a contradiction: ADR over SPEC on two stream engines
  Found: /home/andre/dev/transit-feed-platform/docs/architecture/HIGH-LEVEL-ARCHITECTURE.md (Out of Scope) lists "Connector-framework, second-stream-engine and change-data-capture variants of the ingest and the processors".
  Note: /home/andre/dev/transit-feed-platform/docs/adr/tech/0003-live-stream-processor-kafka-streams.md and /home/andre/dev/transit-feed-platform/docs/adr/tech/0004-historical-writer-pyspark-iceberg.md (both locked) use two engines, Kafka Streams for the Live path and PySpark Structured Streaming for the Historical path, and the same SPEC's Known Constraints names both. The SPEC line most likely means alternative engines for one path, but the source does not say. The ADRs win either way.

[INFO] Not a contradiction: CONVENTIONS and DEFAULTS pin Python dependencies more strictly than the architecture says
  Found: /home/andre/dev/transit-feed-platform/docs/architecture/HIGH-LEVEL-ARCHITECTURE.md (Delivery) says "exact versions for every dependency of the ingest code, lockfiles for the others". /home/andre/dev/transit-feed-platform/CONVENTIONS.md says "Every Python dependency is pinned exactly as `name==version`" and /home/andre/dev/transit-feed-platform/DEFAULTS.md (C-037) says "uv with exact `name==version` pins for Python".
  Note: the stricter rule satisfies the looser one, so no winner was chosen and both are recorded. The ADRs add their own exact pins for two non-ingest packages: /home/andre/dev/transit-feed-platform/docs/adr/tech/0004-historical-writer-pyspark-iceberg.md ("pinned exactly") and /home/andre/dev/transit-feed-platform/docs/adr/tech/0006-summary-build-dbt-core-duckdb.md ("pinned exactly"). If the architecture's narrower wording was meant to apply to history-processor and marts-processor, only those two ADR pins are locked; the rest of the "every Python dependency" rule is a DOC-level choice.

[INFO] Not a contradiction: CONVENTIONS applies the rate limit to more endpoints than the ADR names
  Found: /home/andre/dev/transit-feed-platform/docs/adr/tech/0016-abuse-protection-bucket4j.md (locked, precedence 15) decides to "Rate-limit the public Drill endpoints". /home/andre/dev/transit-feed-platform/CONVENTIONS.md says "Every state-changing endpoint of `console-server` passes through the Bucket4j filter" and asks for a test that the filter is registered on every `POST` route.
  Note: the ADR's decision covers Drill endpoints; the convention widens the enforcement to every state-changing endpoint. No source lists a state-changing endpoint that is not a Drill, so the two may coincide. Not resolved by synthesis. Both are recorded.

[INFO] Ambiguity inside CONVENTIONS: the Kafka 4.3.2 pin lists `hfp-feed-ingest`, which is Python
  Found: /home/andre/dev/transit-feed-platform/CONVENTIONS.md applies "Kafka 4.3.2" to "every Kafka client (`hfp-feed-ingest`, `live-processor`, `console-server`)" and enforces it with a Gradle dependency constraint and a CI task on `kafka-clients`. The same file's Totality: Python section places `hfp-feed-ingest` among the Python services.
  Note: a Gradle constraint cannot cover a Python service. The same file says spike C-015 decides which client libraries `hfp-feed-ingest` uses, and no ADR speaks to the ingest client library. Not resolved by synthesis.

[INFO] Wording gap in CONVENTIONS: the list of message outcomes has no entry for a message that is accepted without a flag
  Found: /home/andre/dev/transit-feed-platform/CONVENTIONS.md says "Every message ends in exactly one of `Rejected`, `Duplicate`, `Late`, `Flagged` or `Ignored`". /home/andre/dev/transit-feed-platform/CONTEXT.md defines Flagged as "kept but marked", and /home/andre/dev/transit-feed-platform/docs/spec/stream-cleaner.qnt has an accepted outcome (`receive_accept`, counter `accepted`).
  Note: read literally, an unflagged accepted message has no outcome in the convention's list, and a Flagged message that is also Late or Duplicate would have two. The conservation invariant the line cites (`received == accepted + duplicates + late`) is consistent with the model. Not resolved by synthesis.

[INFO] ADR numbers collide across the two ADR directories
  Found: ADR numbers 0001 to 0004 exist in both /home/andre/dev/transit-feed-platform/docs/adr/tech/ and /home/andre/dev/transit-feed-platform/docs/adr/domain/. Unqualified "ADR 000N" means the domain ADR in /home/andre/dev/transit-feed-platform/docs/architecture/HIGH-LEVEL-ARCHITECTURE.md (by subject: vehicle identity, event scope, normalization, Drill lane) and the tech ADR inside the tech ADRs (tech 0003 cites "ADR 0001" for Kafka and "ADR 0004" for the historical writer). Tech ADR 0016 disambiguates its own reference with the path docs/adr/domain/.
  Note: synthesized intel uses the prefixes ADR-tech-NNNN and ADR-domain-NNNN. The quoted text in constraints.md and decisions.md keeps the sources' unqualified numbers. No contradiction was found between a tech and a domain ADR.

[INFO] Mutual reference between tech ADR 0009 and tech ADR 0016, outside the classifier cross_refs
  Found: /home/andre/dev/transit-feed-platform/docs/adr/tech/0009-serving-gateway-spring-boot.md says "abuse protection is ADR 0016"; /home/andre/dev/transit-feed-platform/docs/adr/tech/0016-abuse-protection-bucket4j.md lists "Spring Boot 4.2.0 (ADR 0009)" as a decision driver. The classification of 0016 records cross_refs "docs/adr/domain/" and "HIGH-LEVEL-ARCHITECTURE.md" only, so the pair is not in the graph I ran cycle detection on.
  Note: I treated it as a see-also pair, not a blocking cycle, because synthesis here does not follow references and neither ADR's decision depends on the other being resolved first. By the strict reading of the cycle rule (a cycle in the cross-reference graph blocks the cyclic set) it would be a BLOCKER on those two ADRs; the orchestrator can overrule me. I checked all textual "ADR NNNN" references in the 21 ADRs (grep); this is the only pair.

[INFO] References to files outside the ingest set, and one that does not exist
  Found: /home/andre/dev/transit-feed-platform/docs/architecture/hsl-event-platform.md is excluded by design, yet is cited by /home/andre/dev/transit-feed-platform/docs/adr/tech/0015-timetable-path-parquet.md (timetable file sizes and row counts, "measured 2026-11-22"), by /home/andre/dev/transit-feed-platform/docs/architecture/hsl-event-platform-prototype.md (every "section N" reference and the matrix weights) and by /home/andre/dev/transit-feed-platform/CONVENTIONS.md ("step 3 of section 10.1"). "PROTOTYPE.md" is cited by /home/andre/dev/transit-feed-platform/docs/adr/tech/0001-event-log-kafka.md and docs/stack/CONVENTIONS.md.
  Note: I did not read hsl-event-platform.md, so those numbers and step definitions are unchecked. A search of the repository found no file named PROTOTYPE*; /home/andre/dev/transit-feed-platform/docs/architecture/hsl-event-platform-prototype.md matches the cited content (one-way doors, acceptance test), but that mapping is my inference. Spike and triage ids (C-015, C-019 to C-022, C-042, C-024 to C-039) are defined in docs/stack/SPIKES.md and docs/stack/TRIAGE.md, and docs/stack/PROPOSITIONS.md, docs/stack/DEFERRED.md and docs/spec/COVERAGE.md also exist; none is in the manifest and none was read.

[INFO] stream-cleaner.qnt names an invariant that its body does not define
  Found: the header of /home/andre/dev/transit-feed-platform/docs/spec/stream-cleaner.qnt says the three action guards partition the input space, "checked by `inv_partition`". The module body defines inv_conservation, inv_watermark_monotonic, inv_seen_in_window, inv_seen_bounded_by_accepted and inv_counters_nonnegative, and no `inv_partition`.
  Note: not verified whether the partition check lives elsewhere. /home/andre/dev/transit-feed-platform/CONVENTIONS.md relies on the conservation invariant, which does exist. I did not run Quint or Apalache.

[INFO] Model stand-ins and unmeasured values are carried as such
  Found: /home/andre/dev/transit-feed-platform/docs/spec/live-view.qnt uses 2 and 3 ticks as stand-ins for the decided 30 s Vehicle age and 10 s Staleness banner, and says it is checked by typecheck and simulation only (Apalache timed out, so it is not model-checked). /home/andre/dev/transit-feed-platform/docs/spec/stream-cleaner.qnt marks GRACE as OPEN (model value 2, real value "about 60 s and unmeasured"). /home/andre/dev/transit-feed-platform/docs/architecture/HIGH-LEVEL-ARCHITECTURE.md labels the 810/s rate, 21 GB/day, 147 GB, 7-day retention, the 5 s and 95% SLI and the 7.2 GB memory sum as assumptions or single-sample figures.
  Note: tech ADR 0009 and tech ADR 0010 record ASVS and WCAG compliance as "partial" and "not verified". Several ADRs defer a number to a spike (C-021, C-022). The figures are quoted with their caveats in constraints.md and context.md. Nothing in the ADRs or specs was checked against the outside world (versions, release dates, URLs).

[INFO] No PRDs in the ingest set; no competing acceptance variants possible
  Found: the 28 classified documents are 21 ADR, 4 SPEC and 3 DOC.
  Note: with no PRD, the competing-variants check has nothing to compare, and /home/andre/dev/transit-feed-platform/.planning/intel/requirements.md holds no entries.
