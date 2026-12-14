# Phase 5: History capture - Context

**Gathered:** 2026-12-12
**Status:** Ready for planning

<domain>
## Phase Boundary

Phase 5 in `.planning/ROADMAP.md`: a raw history of positions and stop events in an Iceberg lake on SeaweedFS,
written by `refinement-processor`, restart-safe and bounded to 7 days, with its cleanup job and the seams spike
(SPIKE-05); plus the public nonprod URL, the live-feed feature flag and the registry-outage fix (criteria 8 to 10).

The one-day Event-time measurement (SPIKE-03) and the watermark setting are no longer in this phase (D-05).
</domain>

<decisions>
## Implementation Decisions

### What the history holds
- **D-01:** Stop events are archived as well as positions, so Phase 6's past halt rings use the same source as the
  live ones. — **Reversibility:** one-way — a stop event not archived cannot be recovered after the topic's 2 days.
- **D-02:** 7 days are kept, one value in `project.toml`. — **Reversibility:** costly — shortening deletes days that
  cannot be rebuilt.
- **D-03:** The cleanup job (compact and expire) is a Kubernetes CronJob; the same command reruns a past date. Not
  Airflow.
- **D-04:** The cluster's 6 GiB cap may be raised to 8 GiB if the spike shows the history does not fit; the new
  figure and its reason are recorded.

### Live data
- **D-05:** SPIKE-03 moves to Phase 7 and HIST-03's watermark setting is dropped: an archive that appends every
  report reads no watermark. After the history exists, lateness and duplicates can be queried from it (each record
  has Event time and Ingest time), within the 7 days it is kept.
- **D-06:** A test run (`nonprod:run`) refuses while the live flag is on and says to flip it back.
- **D-07:** Test and live data are both archived, each row marked with its source, so playback can show one without
  the other.
- **D-08:** A deploy keeps the flag where it was left.

### Public URL
- **D-09:** The nonprod URL is public, with a reasonable rate limit and no password or cookie (user: "it's kind of
  impossible to enforce it properly since we dont have sing in"). — **Reversibility:** reversible.
- **D-10:** The flag service's page is private, reached through the SSH tunnel (`mise run nonprod:open`). The test
  broker and Prometheus stay private too.

### Restart safety
- **D-11:** The archive query's checkpoint is on a PersistentVolumeClaim, so a deploy or a processor crash leaves no
  gap while the raw topics still hold the data (2 days). The live cleaning query's checkpoint stays as it is.
- **D-12:** A Kafka wipe on nonprod still loses what was not yet archived; the loss is logged. Nonprod's Kafka stays
  ephemeral.

### Decided after research (user, 2026-12-12)
- **D-13:** The map's attribution gains an HSL credit, such as "© HSL 2026" (HSL data is CC BY 4.0), and the
  attribution test covers it. It is the only console screen change in this phase; no UI-SPEC.
- **D-14:** The image-scan findings of `iceberg-spark-runtime-4.1_2.13:1.12.0` (shaded jackson and guava) and of
  Flipt v2.14.2 are accepted, each with an expiry date. — **Reversibility:** reversible.

### Decided during execution (user, 2026-12-12)
- **D-15:** The HTTPS front is Traefik installed into the nonprod cluster, not nginx and certbot on the server host
  (replaces the choice made under "Claude's Discretion" and the 05-01 approval of nginx and certbot). One Duck DNS
  name, `hsl-rudvlad473.duckdns.org`, serves every route: further services get host names under it, because the
  account holds few names (user: "we want to only have 1 duckdns and do internal routing"). This project's nonprod
  is `nonprod.hsl-rudvlad473.duckdns.org` (user, 2026-12-12), its API under `/api/v1/`; prod, once it exists, takes the
  bare name. The Traefik image is a new artifact and
  needs the user's approval by name before any plan installs it. — **Reversibility:** reversible.
- **D-16:** The visitor's address is kept by replacing the k3d serverlb's proxy template at each deploy, so ports 80
  and 443 carry PROXY protocol and the limits work per visitor. It edits a file internal to k3d and is untried. —
  **Reversibility:** reversible.
- **D-17:** Traefik (3.8.1 in the planner's reading) is installed as soon as it is approved, without waiting for its
  image to be 7 days old. The waiver covers this image only; SeaweedFS still waits for 2026-12-15. —
  **Reversibility:** reversible.
- **D-18:** SeaweedFS 4.57 is installed on 2026-12-14, a few hours before its image is 7 days old (user, 2026-12-14,
  choosing "Waive the age rule for SeaweedFS" over waiting for 2026-12-15). It replaces D-17's last clause and covers
  only the digest approved as Q3 in `05-01-SUMMARY.md`. — **Reversibility:** reversible.

### Claude's Discretion
- The rate limit's numbers and where it is enforced.
- The flag service (the roadmap leaves it to planning; Flipt was suggested).
- The HTTPS front and certificate for the URL, and which tests use the URL.
- How a row's source (D-07) is determined at the moment the flag flips.
- The table layout, partitioning and compaction settings.

### Assumption stated to the user, not objected to
- The lake itself is on permanent storage and survives a restart and a reboot.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Scope
- `.planning/ROADMAP.md` (Phase 5), `.planning/REQUIREMENTS.md` (SPIKE-05, HIST-01, 02, 04 to 06)
- `.planning/todos/pending/2026-12-10-give-nonprod-a-duck-dns-url.md`
- `.planning/todos/pending/2026-12-10-switch-nonprod-to-the-live-feed.md`
- `.planning/todos/pending/2026-12-10-keep-good-records-while-the-schema-registry-is-down.md`

### History
- `docs/adr/tech/0004-historical-writer-pyspark-iceberg.md`, `docs/adr/tech/0005-object-store-and-catalog-seaweedfs.md`
- `docs/adr/tech/0008-scheduler-airflow.md` (not used here, D-03)
- `docs/adr/domain/0002-only-position-arrival-departure-are-in-scope.md`, `docs/adr/domain/0005-the-event-log-takes-ars.md`
- `docs/stack/SPIKES.md` (C-021), `docs/stack/CONVENTIONS.md`
- `contracts/event-log.json`, `schemas/VehiclePosition.avsc`, `schemas/StopEvent.avsc`, `project.toml`
- `docs/diagrams/system/position-flow.dfd.md`

### URL
- `docs/adr/tech/0016-abuse-protection-bucket4j.md` (written for the dropped drill endpoints)

### Engineering rules
- `docs/engineering-practices/CONSTITUTION.md`, `docs/engineering-practices/ENGINEERING_PREFERENCES.md`
</canonical_refs>

<code_context>
## Existing Code Insights

- `services/refinement-processor/src/refinement_processor/adapters/inbound/kafka_stream.py`: `startingOffsets=latest`
  and `failOnDataLoss=false`. A query with a new checkpoint skips to the newest offsets, and lost offsets are skipped
  without failing; D-12 needs the loss logged.
- `deploy/base/refinement-processor/deployment.yaml`: the checkpoint is an `emptyDir`; strategy is `Recreate`.
- `deploy/base/fluent-bit/pvc.yaml`: an existing claim on k3d's `local-path`, which does not enforce its size.
- `deploy/overlays/nonprod/2-platform/kustomization.yaml`: Kafka's storage is ephemeral on nonprod.
- Raw topics keep 2 days (`contracts/event-log.json`).
- Server, read 2026-12-12: one 320 GB virtual disk, 314 GB usable, 257 GB free; 15 GiB RAM, 8 CPUs; the cluster
  node used 4.1 of its 6 GiB (one reading). Docker's build cache held 25 GB, about 19 GB reclaimable. Kafka's topic
  caps add up to about 85 GB.
- Size estimate, not measured: at most about 6 GB a day of continuous live feed (810 reports/s from one evening,
  85 bytes each as Avro in Kafka).
</code_context>

<specifics>
## Specific Ideas

No specific references beyond the decisions above.
</specifics>

<deferred>
## Deferred Ideas

- Cookie-based guarding of the history endpoints: explained to the user and not taken (D-09).

### Reviewed Todos (not folded)
- The three todos marked `resolves_phase: 5` are roadmap criteria 8 to 10.
- The other matches, including the processor restart after a resume, the Schema Registry restart and the first
  cluster start, were not folded; the user was told and did not ask for them.
</deferred>

---

*Phase: 5-History capture*
*Context gathered: 2026-12-12*
