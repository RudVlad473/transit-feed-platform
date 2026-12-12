<!-- markdownlint-disable MD013 -->

# Phase 5: History capture - Research

**Researched:** 2026-12-12
**Domain:** Spark Structured Streaming into Iceberg on SeaweedFS, a self-hosted feature flag, a public HTTPS front, a consumer fix
**Confidence:** HIGH for the seams and failure modes (probed locally), MEDIUM for memory and the public front (not run on the server)

## How the claims are marked

- `[VERIFIED: ...]`: a repository file read in this research, or a probe or command run in it.
- `[CITED: url or path]`: official documentation, or a file whose text was seen only through a shell command.
- `[ASSUMED]`: general knowledge or inference, not checked.

All probes ran on the developer's machine (WSL) in throwaway containers that were removed afterwards. Nothing was deployed, restarted or changed on the server or the cluster. The server was only read (`free`, `df`, `ss`, `docker stats`, `kubectl get`, the kubelet stats summary, `apt-cache policy`, one TCP connect to `mqtt.hsl.fi:1883`). The `web-access` MCP was not on this session's tool list, so web facts come from Context7, Exa and the package registries. These probes do not replace SPIKE-05: none measured memory or speed on the server under load.

## Summary

The built-in SeaweedFS Iceberg REST catalog works with the pinned stack. PySpark 4.1.3 in the existing `refinement-processor:dev` image (with its pruned jar set), plus `iceberg-spark-runtime-4.1_2.13:1.12.0` and `iceberg-aws-bundle:1.12.0`, created a partitioned table through SeaweedFS 4.56, streamed into it, survived a hard kill with no duplicate and no gap, ran the maintenance procedures, and DuckDB 1.5.6 read the result. [VERIFIED: local probe] Lakekeeper is not needed unless SPIKE-05 finds a memory problem.

Three failure modes were reproduced, and each one must shape the plan:

1. **Compaction plus snapshot expiry can create duplicate rows.** With `retain_last => 1`, replaying one uncommitted micro-batch after maintenance wrote it twice (75,000 rows, 73,000 distinct). With `retain_last => 100` it did not. [VERIFIED: local probe]
2. **A persistent checkpoint silently loses data after a Kafka wipe.** A recreated topic is read from the old offset, so records that exist are skipped, in one of two cases with no warning at all. [VERIFIED: local probe] D-11 puts the checkpoint on a claim, so this would happen after every nonprod reboot.
3. **A reverse proxy turns every `console-server` restart into a dead page.** `EventSource` never reconnects after a non-200 answer (502, 429, 503). [CITED: https://html.spec.whatwg.org/multipage/server-sent-events.html]

**Primary recommendation:** run SPIKE-05 first, on the cluster. Then build two archive queries with Iceberg's native streaming sink (1-minute trigger, checkpoint directory keyed by Kafka topic id), a Spark CronJob that keeps at least 100 snapshots, Flipt v2 read by the ingest alone, and Traefik installed in the cluster as the public front (D-15, in place of the nginx and certbot first recommended) with a client-side stream reconnect. Plan for the 8 GiB cap.

**Console screens (asked explicitly):** no requirement or criterion asks for a screen change. The flag UI is the flag service's own. One obligation does: HSL data is CC BY 4.0 and asks for a credit such as "© HSL 2026" [CITED: https://www.hsl.fi/en/hsl/open-data], and the page credits only OpenFreeMap, OpenMapTiles and OpenStreetMap [VERIFIED: `services/console-client/src/pages/live-vehicles/ui/attribution.tsx:10-23`]. Criteria 8 and 9 together publish live HSL data, so one attribution line is recommended. That is the user's decision (Open Question 1). The stream reconnect changes behaviour, not a screen.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### What the history holds

- **D-01:** Stop events are archived as well as positions, so Phase 6's past halt rings use the same source as the
  live ones. — **Reversibility:** one-way — a stop event not archived cannot be recovered after the topic's 2 days.
- **D-02:** 7 days are kept, one value in `project.toml`. — **Reversibility:** costly — shortening deletes days that
  cannot be rebuilt.
- **D-03:** The cleanup job (compact and expire) is a Kubernetes CronJob; the same command reruns a past date. Not
  Airflow.
- **D-04:** The cluster's 6 GiB cap may be raised to 8 GiB if the spike shows the history does not fit; the new
  figure and its reason are recorded.

#### Live data

- **D-05:** SPIKE-03 moves to Phase 7 and HIST-03's watermark setting is dropped: an archive that appends every
  report reads no watermark. After the history exists, lateness and duplicates can be queried from it (each record
  has Event time and Ingest time), within the 7 days it is kept.
- **D-06:** A test run (`nonprod:run`) refuses while the live flag is on and says to flip it back.
- **D-07:** Test and live data are both archived, each row marked with its source, so playback can show one without
  the other.
- **D-08:** A deploy keeps the flag where it was left.

#### Public URL

- **D-09:** The nonprod URL is public, with a reasonable rate limit and no password or cookie (user: "it's kind of
  impossible to enforce it properly since we dont have sing in"). — **Reversibility:** reversible.
- **D-10:** The flag service's page is private, reached through the SSH tunnel (`mise run nonprod:open`). The test
  broker and Prometheus stay private too.

#### Restart safety

- **D-11:** The archive query's checkpoint is on a PersistentVolumeClaim, so a deploy or a processor crash leaves no
  gap while the raw topics still hold the data (2 days). The live cleaning query's checkpoint stays as it is.
- **D-12:** A Kafka wipe on nonprod still loses what was not yet archived; the loss is logged. Nonprod's Kafka stays
  ephemeral.

#### Assumption stated to the user, not objected to

- The lake itself is on permanent storage and survives a restart and a reboot.

### Claude's Discretion

- The rate limit's numbers and where it is enforced.
- The flag service (the roadmap leaves it to planning; Flipt was suggested).
- The HTTPS front and certificate for the URL, and which tests use the URL.
- How a row's source (D-07) is determined at the moment the flag flips.
- The table layout, partitioning and compaction settings.

### Deferred Ideas (OUT OF SCOPE)

- Cookie-based guarding of the history endpoints: explained to the user and not taken (D-09).

#### Reviewed Todos (not folded)

- The three todos marked `resolves_phase: 5` are roadmap criteria 8 to 10.
- The other matches, including the processor restart after a resume, the Schema Registry restart and the first
  cluster start, were not folded; the user was told and did not ask for them.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID       | Description (from REQUIREMENTS.md, shortened)                                                                  | Research support                                                              |
| -------- | -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| SPIKE-05 | Before the archive query: PySpark streaming write to SeaweedFS and its catalog, a DuckDB `iceberg` read, each process's memory; decides catalog | "SPIKE-05: what to measure"; both seams already pass locally                  |
| HIST-01  | SeaweedFS serves S3 and its built-in Iceberg REST catalog on two ports from one `weed` process, tables in a table bucket; Lakekeeper fallback | Pattern 1 (verified flags, bucket creation)                                   |
| HIST-02  | `refinement-processor` writes every position and stop event with its Kafka offset, kept 7 days; nothing cleaned stored | Patterns 2 and 3                                                              |
| HIST-04  | `pyspark==4.1.3` and `iceberg-spark-runtime-4.1_2.13:1.12.0` pinned, a test fails when they disagree; VER-02 Python rules | Standard Stack, Validation Architecture                                       |
| HIST-05  | A restart test shows stop and restart of the processor adds no duplicate rows                                  | Patterns 2 and 3, Pitfalls 1 and 2                                            |
| HIST-06  | Compaction and expiry, rerunnable for a past date, by a CronJob (D-03)                                         | Pattern 4, Pitfall 1                                                          |

Roadmap criteria 8 (public URL), 9 (live-feed flag) and 10 (registry outage) have no requirement ID; Patterns 5 to 7 cover them.
</phase_requirements>

## Project Constraints (from CLAUDE.md)

Project `CLAUDE.md` and the user's global rules; treat them like locked decisions.

- Add `@docs/engineering-practices/CONSTITUTION.md` to the `<context>` of every plan that touches scaffolding, tooling, CI or deploy config, and run `rushmore update` before shipping if any was added or swapped. A lint-enforced rule does not go in the Constitution.
- Nonprod: `mise run nonprod:deploy`, `mise run nonprod:run -- <command>`, `mise run nonprod:open` / `close`. When refused, do what the message says.
- At most 2 subagents at a time. Plan-checker runs once with at most one revision.
- Test expected values are literals or spec values (X-02). Mutate only functions whose lines the phase changed. Verification runs `/review-tests --depth full`, `/rushmore review` (with the preset path `/home/andre/dev/custom-ai-skills/docs/reference/engineering-preferences/ENGINEERING_PREFERENCES.md`) and `/review-comments` over the phase diff.
- Test timing: only the edited file while editing; touched service suite plus `mise run gate:fast` before a commit; browser specs only when client, server or deploy changed; everything once at phase close.
- Judge looks and performance in a visible browser window only.
- Every bug fix (criterion 10 is one) gets a test that fails without the fix.
- Constitution: hexagonal layers with import-linter contracts; SQL only in `.sql` files run through `adapters/sql_query.py`; role words for type names; every image pinned by digest; a new tool or third-party image needs the user's approval and a pin; an existing tool before a new script; a new runnable script gets a mise task with a verb from the closed set; only `console-server` is exposed by the cluster.
- Keep any showcase or CV motive out of project documents.

## Architectural Responsibility Map

| Capability                              | Primary tier                        | Secondary                  | Rationale                                                        |
| --------------------------------------- | ----------------------------------- | -------------------------- | ---------------------------------------------------------------- |
| Raw history write                       | `refinement-processor` (Spark)      | SeaweedFS                  | Roadmap: a second streaming query of the processor               |
| Table catalog and object storage        | Database / storage (SeaweedFS)      | -                          | ADR-tech-0005                                                    |
| Compaction, expiry, 7-day retention     | CronJob (processor image)           | SeaweedFS                  | D-03                                                             |
| Row source (test or live)               | `hfp-feed-ingest`                   | processor copies it        | Only the ingest knows which broker delivered a message           |
| Flag storage and UI                     | Flipt                               | -                          | Criterion 9                                                      |
| Flag evaluation                         | `hfp-feed-ingest` (OpenFeature)     | cluster scripts (read)     | Only the ingest changes behaviour; no Java or browser reader     |
| TLS, rate limit                         | Traefik in the cluster              | k3d serverlb (ports, PROXY protocol) | D-15; no cluster recreate                              |
| Stream reconnect                        | Browser (`console-client`)          | -                          | The browser gives up on non-200                                  |
| Registry-outage handling                | `console-server` inbound Kafka adapter | -                       | The skip is in that adapter                                      |

## Standard Stack

### Core

| Component | Version | Purpose | Evidence |
| --------- | ------- | ------- | -------- |
| `pyspark` | 4.1.3 (already pinned) | streaming write | [VERIFIED: `services/refinement-processor/pyproject.toml:20` `"pyspark==4.1.3"`] 4.2 and 4.3 exist on PyPI but Iceberg publishes no runtime for them in the artifact listed below |
| `org.apache.iceberg:iceberg-spark-runtime-4.1_2.13` | 1.12.0 (Central, 2026-09-25, 48 MB) | Iceberg sink, procedures | [VERIFIED: Maven Central metadata; probe] sha256 `3123c3798af642dd537230923548e013ef41cc28b6626e5225808cf5670a0f82` |
| `org.apache.iceberg:iceberg-aws-bundle` | 1.12.0 (69 MB) | `S3FileIO` and SigV4 (AWS SDK) | [VERIFIED: probe] sha256 `dd7e49ffa4ac9b215bed846581991259e3aec9bb2fa08d6cec029c46cd66d957` |
| `chrislusf/seaweedfs` | 4.57 (2026-12-07), digest `sha256:ac75168c58bd25cb9a01ae7e41647373c53a20894ed5696f3aa2d17f12a29e6f` | S3 and Iceberg REST catalog | 4.57: 0 HIGH/CRITICAL findings, but younger than the project's 7 days until 2026-12-15, and not probed. 4.56 (digest `sha256:01e431db4f26c46be5c9a038e52931e7a067066b4d1fa3cbf08f720481f8466d`) is what was probed; it has 7 HIGH findings with fixes. [VERIFIED: Docker Hub API, trivy 0.76.2, probe] |
| `docker.flipt.io/flipt/flipt` | v2.14.2 (2026-11-18), digest `sha256:121830e237c3a0d2b875f73905944d6ff301fdd7881c5abdec5f24f5549537e8` | flag service with UI | [VERIFIED: probe] 9 HIGH findings, all with fixes, no newer release |
| `openfeature-sdk` | 0.11.0 (2026-11-30) | OpenFeature API in the ingest | [VERIFIED: PyPI, probe]; legitimacy verdict SUS, see audit |
| `openfeature-provider-ofrep` | 0.3.0 (2026-05-07) | generic OFREP provider for Flipt | [VERIFIED: PyPI, probe]; SUS, see audit |
| `docker.io/library/traefik` and its CRD file | v3.8.1 (2026-12-07), candidate; plan 05-06 collects the digests and asks for approval | public front: TLS, ACME, rate limit | [VERIFIED: GitHub release API] image not scanned in this research |

### Alternatives considered

| Instead of | Could use | Why not |
| ---------- | --------- | ------- |
| Built-in catalog | Lakekeeper (0.15.x) plus PostgreSQL | A second service and a database; only if SPIKE-05 fails (ADR-tech-0005) |
| Flipt v2 | Flipt v1.62.1 (GPL-3.0, SQLite) | Also worked in the probe (create, toggle, persist, OFREP, about 17 MiB). v2 is the line with new releases. v2's server is under the Fair Core License (non-compete, self-hosting allowed) [CITED: https://docs.flipt.io/v2/licensing]; if the user wants an OSI licence, take v1. v1 was not scanned |
| Traefik installed by us | k3s's bundled Traefik | Disabled in `deploy/k3d/cluster.yaml`; enabling it changes the server's arguments, which needs a cluster recreate and drops the claims |
| Traefik in the cluster | nginx and certbot on the server host | The first recommendation, approved in 05-01 and replaced by the user (D-15) |
| `weed server` | `weed mini` | `mini` also starts an admin UI without a password and a maintenance worker, even with `-admin.ui=false` [VERIFIED: probe] |

**Do not add** SeaweedFS's own table-maintenance worker: D-03 chooses a CronJob, and two maintainers would expire snapshots under different rules (see Pitfall 1). `weed server` does not start it.

## Package Legitimacy Audit

| Package | Registry | Source repo | Verdict | Disposition |
| ------- | -------- | ----------- | ------- | ----------- |
| `openfeature-sdk` 0.11.0 | PyPI, 30 releases | github.com/open-feature/python-sdk | [SUS]: "too-new", "unknown-downloads" | [WARNING: flagged as suspicious, verify before using.] Planner adds `checkpoint:human-verify` |
| `openfeature-provider-ofrep` 0.3.0 | PyPI, 4 releases | github.com/open-feature/python-sdk-contrib | [SUS]: "unknown-downloads" | [WARNING: flagged as suspicious, verify before using.] Same checkpoint |

Both are the OpenFeature project's own packages, and Flipt's documentation points to OFREP [CITED: https://docs.flipt.io/v2/integration/openfeature]; the SUS signals come partly from PyPI publishing no download counts. `requests` (OFREP's dependency) is already in `uv.lock`.
**Removed [SLOP]:** none.

The seam covers npm, PyPI and crates only. The two Maven jars were checked against Central's `.sha1`; the images and apt packages need the user's approval under Constitution Section 4. Do one `checkpoint:human-verify` listing all of: the two PyPI packages, the two jars, the SeaweedFS and Flipt images, nginx and certbot. (Done in plan 05-01; D-15 then withdrew the last two, and Traefik is approved in plan 05-06.)

## Vulnerability findings that will stop the gate

[VERIFIED: trivy 0.76.2 run 2026-12-12]

- `iceberg-spark-runtime-4.1_2.13-1.12.0.jar` holds shaded jackson 2.21.4 (5 HIGH CVEs) and guava 33.7.1 (CVE-2026-102554), all with fixed versions. 1.12.0 is the newest release. The recorded exception of 2026-12-06 covers pyspark's shaded jars only, so this needs a **new user decision** before the processor image passes `gate:images`.
- SeaweedFS 4.56: busybox and OpenSSL findings. 4.57 scans clean.
- Flipt v2.14.2: the same Alpine findings plus `klauspost/compress` and `golang.org/x/net`. Needs a recorded acceptance with expiry (as `registry:3.1.3` got) or a different choice.

## Architecture Patterns

### System diagram

```text
HSL MQTT ──┐                      ┌─ Flipt (flag "live-feed") ◄── person, through the tunnel
           ├─► hfp-feed-ingest ◄──┘      (polls every few seconds, keeps last value on error)
Mosquitto ─┘        │  record header feed_source = live | test
                    ▼
        hfp.vehicle-position.v1        hfp.stop-event.v1
                    │                        │
   refinement-processor (one JVM) ───────────┤
     query 1 live cleaning (emptyDir checkpoint, 1 s) ──► clean topic ──► console-server
     query 2 archive positions  (claim, 1 min) ──┐                          ▲
     query 3 archive stop events (claim, 1 min) ─┤          stop events ────┘
                                                 ▼
                      SeaweedFS: Iceberg REST :8181 + S3 :8333 (claim)
                                                 ▲
                      CronJob: delete old days, compact, expire, remove orphans

visitor ──HTTPS──► serverlb (:80, :443, PROXY protocol) ──► Traefik (limits) ──► console-server
```

### Pattern 1: SeaweedFS as one `weed server` process

**Verified arguments** (also ran as uid 10001 on a read-only root with writable `/data` and `/tmp`):

```text
server -dir=/data -filer -s3 -s3.port.iceberg=8181 -s3.port.lance=0
       -ip=127.0.0.1 -ip.bind=127.0.0.1 -s3.ip.bind=0.0.0.0
       -master.volumeSizeLimitMB=1024 -volume.max=0
```

- With those bind flags only 8181 and 8333 answer from other containers; master, filer and volume ports do not. This matters: the filer's IAM gRPC port is unauthenticated and logs a warning saying so. [VERIFIED: probe]
- Credentials: env `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` become the admin identity. An unauthenticated namespace list answers 403. [VERIFIED: probe]
- `weed server` ignores `S3_TABLE_BUCKET`. Create the bucket once, as a deploy step: `echo 's3tables.bucket -create -name history -account 000000000000' | weed shell -master=127.0.0.1:9333`. Without `-account` the command errors. [VERIFIED: probe] Make the step idempotent by listing first (running create twice was not tried).
- Probes: `tcpSocket` on 8333 and 8181. An HTTP GET on S3 `/` answers 403, which a kubelet counts as failure. [VERIFIED: probe for the 403]
- Manifests: Deployment (`Recreate`), ClusterIP Service, claim, a Secret created at deploy time (never committed), in `deploy/base/seaweedfs/`, part of `nonprod/2-platform`.
- The claim is `local-path`: it survives a reboot but not `k3d cluster delete`, and its size is not enforced. [VERIFIED: `deploy/base/fluent-bit/pvc.yaml` header]

### Pattern 2: two archive queries with Iceberg's native streaming sink

One table per topic (`lake.history.positions`, `lake.history.stop_events`): the schemas differ, and the native sink is what gives restart safety. Do **not** use `foreachBatch` with a batch append; it loses the epoch check.

How restart safety works: each commit stores `spark.sql.streaming.queryId` and `epochId` in the snapshot summary, and a replayed epoch is skipped if a walk back from the current snapshot finds it. [VERIFIED: apache/iceberg tag `apache-iceberg-1.12.0`, `spark/v4.1/.../SparkWrite.java:565-618`; probe: deleting the newest `commits/` file and restarting gave rows = distinct = 73,000]

Query settings:

| Setting | Value | Reason |
| ------- | ----- | ------ |
| Trigger | `processingTime="1 minute"`, from env so tests use seconds | Iceberg advises at least 1 minute [CITED: https://iceberg.apache.org/docs/latest/spark-structured-streaming/] |
| `maxOffsetsPerTrigger` | its own constant, about 500,000 | `MICRO_BATCH.max_offsets` is 10,000 [VERIFIED: `settings.py:48`]; at 1 minute that is 167 reports/s against about 810 live, so the archive would fall behind for good. 500,000 is [ASSUMED]; the spike sizes it |
| `startingOffsets` | `earliest` | A new checkpoint must take what the topic still holds (D-11); the live query keeps `latest` |
| `failOnDataLoss` | `false`, with loss detection (Pattern 3) | otherwise a wipe crash-loops the pod |
| `includeHeaders` | `true` | carries `feed_source` [ASSUMED: column is an array of key/value structs] |
| `fanout-enabled` | `true` | no sort in a streaming write [CITED: same Iceberg page] |

Table layout (recommendation):

- Columns: every field of the Avro schema by its own name, plus `feed_source STRING`, `kafka_topic_id STRING`, `kafka_partition INT`, `kafka_offset BIGINT`, `appended_time TIMESTAMP` (the Kafka record timestamp), `undecoded_value BINARY` (null unless the record could not be decoded).
- **Partition by `days(appended_time)`, not Event or Ingest time.** Both raw topics use `LogAppendTime` [VERIFIED: `contracts/event-log.json:21,82`], so it is never null and follows offset order. An undecodable row has no Ingest time and would otherwise sit in a null partition that retention never deletes. Event time comes from vehicle clocks.
- `kafka_topic_id` is required: offsets restart at 0 after a wipe, so `(partition, offset)` alone is not unique. [VERIFIED: probe]
- "Every record": the current decoder marks a record undecodable unless it has the **latest** registered schema id [VERIFIED: `adapters/inbound/decode_positions.sql`, read by shell; README "Limits"]. For the archive, load every registered version of the subject (`get_versions` / `get_version` exist in confluent-kafka 2.16.2 [VERIFIED: attribute check]), decode each frame with its own version, union by column name, and keep the bytes of anything else in `undecoded_value`. Otherwise records written before a schema change are lost.
- Table properties: `write.metadata.delete-after-commit.enabled=true`, `write.metadata.previous-versions-max=100` [ASSUMED values].

`feed_source` (D-07, the discretion item): the ingest builds one MQTT client per broker and closes its source value over that client's produce calls, sent as a Kafka record header `feed_source` with a `StrEnum` of `live` and `test`. The mark is then tied to the connection that delivered the message, so a flip cannot mislabel. A header needs no Avro change and leaves the Clean topic alone. Rows from before this phase have none (null).

### Pattern 3: checkpoint keyed by topic id, and loss logging (D-11, D-12)

Measured with `failOnDataLoss=false` on one checkpoint [VERIFIED: local probe, Kafka broker plus the processor image]:

| Case | What Spark did | Warning | Progress shows |
| ---- | -------------- | ------- | -------------- |
| A: topic recreated, new end (30) below checkpoint (100) | read nothing; the next run started at 30, so records 0 to 29 were never read | yes, "offset was changed from 100 to 30" | `startOffset` 100 > `endOffset` 30 |
| B: topic recreated, new end (250) above checkpoint (100) | read 100 to 249; records 0 to 99 skipped | **none** | looks normal |
| C: records trimmed past the checkpoint | read from 150 | yes, "Some data may have been lost" | `numInputRows` 50 against an offset range of 100 |

Therefore:

1. At start, get the topic id: `AdminClient.describe_topics(TopicCollection([topic]))[topic].result().topic_id` [VERIFIED: probe].
2. Checkpoint location: `<claim>/<table>/<topic_id>`. A new incarnation gets a new checkpoint and is read from `earliest`, which fixes A and B. If another id's directory exists, log `topic_recreated` with the old id and the last offset held for it.
3. While running, compare the id periodically; on change, exit so the restart picks the new directory (the restart also refetches schema ids, which a wipe can reassign).
4. In the listener, per source: `lost = (end - start) - numInputRows`; log `offsets_lost` when positive (case C) or when `end < start`. In pyspark the offsets arrive as strings, so parse them under a test. [VERIFIED: progress output; parsing form ASSUMED]

The claim is for the archive only; the live checkpoint stays an `emptyDir` (D-11). One leftover: deleting the claim while the lake survives rereads up to 2 days and duplicates them. State it in the README; HIST-05 is about restarts.

**Process coupling.** The archive must not take down the live map:

- `QueryHealthListener` is registered for the whole session: every query's progress refreshes liveness and any query's termination marks the process stopped [VERIFIED: `adapters/outbound/query_health.py:32-41`]. Filter by the live query's id, or a hung live query is hidden by the archive and a failed archive kills the pod.
- `__main__` waits on one query [VERIFIED: `__main__.py:64-68`]. Start the live query first, then supervise the archive queries: on failure log it and restart that query with backoff. An unreachable SeaweedFS must not stop the process.
- Consider `spark.scheduler.mode=FAIR` with a pool per query, so a 1-minute batch does not queue ahead of the 1-second one on `local[2]` [CITED: https://spark.apache.org/docs/latest/job-scheduling.html; whether pyspark's local property reaches the stream thread is ASSUMED]. The spike's latency reading decides.

### Pattern 4: upkeep CronJob (D-03, HIST-06)

Same image, command such as `python -m refinement_processor.upkeep [--date YYYY-MM-DD]`, default yesterday in UTC, `concurrencyPolicy: Forbid`, `restartPolicy: Never`. Steps per table, in this order:

1. `DELETE FROM <table> WHERE appended_time < :cutoff`, where `cutoff = date - (history_days - 1)` at 00:00 UTC and `history_days` is `[history] days = 7` in `project.toml` (D-02). Computed from the argument, so a rerun for a past date deletes nothing new. This keeps 7 complete days plus today.
2. `rewrite_data_files` limited to the partition of `date` (a closed day, so no overlap with appends), target file 128 MB [ASSUMED size].
3. `rewrite_manifests`.
4. `expire_snapshots(..., older_than => <now>, retain_last => 100)`. **Never `retain_last => 1`** (Pitfall 1).
5. `remove_orphan_files(..., prefix_listing => true)`. Without `prefix_listing` it fails with `No FileSystem for scheme "s3"`. [VERIFIED: probe]

Pass fully qualified names (`lake.history.positions`); `history.positions` logged `CATALOG_NOT_FOUND` noise. [VERIFIED: probe] Files of deleted days leave disk one run later, because the retained snapshots still reference them, so size disk for 8 to 9 days.

Rerun for a past date: `kubectl create job --from=cronjob/...` cannot change arguments, so the task must render the Job and set the argument [ASSUMED]. Its name has to satisfy Constitution Section 6 (every `cluster.fish` subcommand is `nonprod:<subcommand>`, closed verb set).

### Pattern 5: flag service and the ingest switch (criterion 9)

- **Flipt v2**, `local` storage on a claim, telemetry and update checks off:

```yaml
storage:
  default:
    backend:
      type: local
      path: /var/opt/flipt/flags
    branch: main
meta:
  telemetry_enabled: false
  check_for_updates: false
```

Verified: create, toggle, value kept across container recreation, a second create answers 409 and leaves the value, OFREP evaluation, about 19 MiB idle, runs as uid 10001 on a read-only root. The UI served 200; toggling **by clicking in the UI** was not tried. [VERIFIED: probe]

- **Seed (D-08):** a deploy step POSTs the boolean flag `live-feed`, `enabled: false`, to `/api/v2/environments/default/namespaces/default/resources` and accepts 409.
- **Only the ingest reads it**, through OpenFeature:

```python
# Source: probe with openfeature-sdk 0.11.0 and openfeature-provider-ofrep 0.3.0
from openfeature import api
from openfeature.contrib.provider.ofrep import OFREPProvider

api.set_provider(OFREPProvider("http://flipt:8080", timeout=1.0))
details = api.get_client().get_boolean_details("live-feed", False)
```

An unreachable server returns **the default** with `reason=ERROR`, `error_code=GENERAL`; a missing flag gives `FLAG_NOT_FOUND`. [VERIFIED: probe] So on `ERROR` keep the current mode; otherwise a Flipt restart flips nonprod back to the test broker.

- Poll every 2 to 5 s. On change: `stop()` the current `MqttFeedConsumer`, build one for the other broker, log `broker_selected`. Calling paho's `disconnect` from the poll thread is [ASSUMED] safe; an integration test must show the switch both ways.
- `idle_ends_liveness=not settings.test_environment` [VERIFIED: ingest `__main__`, read by shell] must follow the live mode, not the start-up value.
- Settings: an optional `flag_service_url`; when unset, `test_environment` (default `False`) still decides [VERIFIED: ingest `settings.py:59-73`], so existing integration tests are unchanged.
- **Scripts that assume test mode** (all must change):
  - `deploy.fish` stage 9 `ingest_names_test_broker` matches anywhere in the log for `mosquitto` [VERIFIED: `deploy.fish:49-54,177` by grep]. With the flag on it must be skipped (D-08), and after a flip it must read the newest `broker_selected` line.
  - `run.fish` must refuse while the flag is on (D-06), and also when the flag cannot be read. From the developer machine: GET `.../resources/flipt.core.Flag/live-feed` (answers 200 [VERIFIED: probe]) through `kubectl get --raw /api/v1/namespaces/hsl-platform/services/flipt:8080/proxy/...` [ASSUMED path].
  - `gate.fish --browser` deploys then runs, so it inherits the refusal.
- **UI access (D-10):** have `cluster.fish open` also start a `kubectl port-forward` to Flipt on a new `[nonprod]` port and `close` end it. A second NodePort would fail `check_exposed_services` [VERIFIED: `gate.fish:205-223` by grep] and need a k3d port change.
- The server reaches `mqtt.hsl.fi:1883`. [VERIFIED: TCP connect] HSL also offers TLS on 8883 and prefers it [CITED: https://digitransit.fi/en/developers/apis/5-realtime-api/vehicle-positions/high-frequency-positioning/]; switching is out of scope.

### Pattern 6: public HTTPS front (criterion 8)

**Rewritten 2026-12-12 for D-15:** Traefik inside the cluster replaces the nginx and certbot on the server host that this section first described. Plans 05-06 and 05-18 hold the steps.

What was read on the server that day, changing nothing:

- The k3d serverlb (`ghcr.io/k3d-io/k3d-proxy:5.9.0`) is an nginx `stream` proxy with no `proxy_protocol`, so the node sees its address and not the visitor's. Its template reads only `workerConnections` and `defaultProxyTimeout` from the settings. [VERIFIED: template and rendered config in the running container]
- It publishes the console's port too, although `cluster.yaml` says `server:0`. [VERIFIED: `docker ps`]
- `k3d node edit --port-add` works on the serverlb only, so publishing on the server node needs a recreate. It replaces the serverlb container and writes only its `values.yaml`, so an edited template is lost there. [VERIFIED: `--help` on the server; k3d v5.9.0 `pkg/client/node.go`, `loadbalancer.go`] The port edit itself is untried.
- Claims are `local` volumes [VERIFIED: `kubectl get pv`]. The only network policies are Strimzi's two. The node used 4.459 GiB of 6 GiB (one reading).
- Both `hsl-rudvlad473.duckdns.org` and `nonprod.hsl-rudvlad473.duckdns.org` answer 62.83.180.214, the server's address, on 1.1.1.1 and 8.8.8.8, with no AAAA record.

Traefik facts the design rests on:

- Version: 3.8.1 (2026-12-07) is the candidate. 3.8.2 (2026-12-10) is younger than 7 days; 3.8.0 has three high advisories fixed in 3.8.1. [VERIFIED: GitHub releases and advisories]
- The CRD provider lists and watches Secrets in every namespace it watches, with no option to turn that off [CITED: `pkg/provider/kubernetes/crd/client.go`], so it gets a namespace of its own and an ExternalName Service to console-server.
- `inFlightReq` groups by request host unless told otherwise, and `rateLimit` by remote address. [CITED: middleware docs] The host key is the raw `Host` header, port included [VERIFIED: oxy 2.3.2 `extractHost`], so the total cap is keyed by a header the front sets itself.
- A streaming response is flushed as it is written [CITED: service docs, `responseForwarding.flushInterval`]; entry point defaults are read 60 s, write 0, idle 180 s [CITED: entry points docs].
- The ACME storage file is refused unless its mode is 600 [VERIFIED: v3.8.1 `local_store_unix.go`]; with `fsGroup` on a `local` volume the kubelet would loosen it [ASSUMED], hence `fsGroupChangePolicy: OnRootMismatch`.
- The docs call the ACME e-mail required; no check of it is in v3.8.1's account code [VERIFIED: `account.go`], and a registration without one was not tried. Traefik's ACME issues nothing for Gateway API listeners (from the planning brief, not checked here), so routes are IngressRoute objects.
- Middleware state is assumed to be per route, so the request rate counts separately on the stream route. [ASSUMED]

- **Numbers (discretion):** 10 requests/s, burst 40 per address (a load is about a dozen requests: page, assets, 5 clock samples [VERIFIED: `clock-sync.ts` `FIRST_SAMPLES: 5`], the stream); 4 streams per address; 50 in total. All [ASSUMED]; confirm that a page load and the chosen test never get 429.
- The 50-stream ceiling bounds bandwidth and `console-server`'s memory. `maxEmitters` defaults to 500 and `maxHeldPoints` to 1,000,000 [CITED: `StreamSettingsRecord.java`, `BacklogSettingsRecord.java`, read by shell]; a live backlog is large and `console-server` has a 512 Mi limit. Bytes per viewer were not measured.
- Stream heartbeats are 15 s by default. [CITED: `StreamSettingsRecord.java`]
- Certificate: Traefik's resolver with HTTP-01, which is compatible with the redirect to https [CITED: ACME docs]; it renews by itself 30 days before expiry. Staging CA first, with its own storage file: 5 failed validations per name per hour and 5 identical certificates per 7 days. [CITED: https://letsencrypt.org/docs/rate-limits/] `duckdns.org` is on the Public Suffix List, so the subdomain has its own domain budget [CITED: community reports, not the list itself].
- Duck DNS: the server's address is static, so the record is set once on Duck DNS's site; no token needs to live on the server or in the public repository [ASSUMED]. The name is chosen and set (D-15).
- Ports published by Docker pass the nftables input chain, so `harden.sh` needs no rule for 80 and 443 and cannot close them: Docker's loopback default and the explicit addresses in `cluster.yaml` are what keeps every other port private. [CITED: Constitution Section 4]
- **Client reconnect (needed):** the hook opens one `EventSource` and has no `error` handling [CITED: `use-vehicle-stream.ts`, read by shell]. When `readyState` is `CLOSED` after an error, close and open a new one after a few seconds. This also covers the existing 503 capacity answer. Test it against the test SSE server: 502 first, then a stream.
- **Which tests use the URL:** make Playwright's `baseURL` (hard-coded `http://127.0.0.1:18473` [CITED: `tests/browser/playwright.config.ts`]) overridable and run the `page-load` project against the public URL once. Scenario projects stay on the tunnel; they need the test broker anyway.

### Pattern 7: keep good records during a registry outage (criterion 10)

Today every `RecordDeserializationException` is skipped with `seek(offset + 1)` [VERIFIED: `VehicleReportConsumer.java:276-279` by grep]. What Confluent 8.4.1 actually throws, run against a closed port and fake registries [VERIFIED: local Java probe]:

| Condition | Cause under `SerializationException` |
| --------- | ------------------------------------ |
| connection refused | `java.net.ConnectException` |
| unknown host | `java.net.UnknownHostException` |
| registry 500 or 503 | `RestClientException` status 500 / 503 (after 4 attempts) |
| schema id not found | `RestClientException` status 404 |
| truncated payload | **`java.io.EOFException`** |
| garbage payload | `org.apache.avro.InvalidNumberEncodingException` |
| no magic byte | `java.lang.IllegalArgumentException` |

So "the cause is an `IOException`" is wrong: it would retry a truncated record forever. Match exactly:

```java
for (@Nullable Throwable cause = failure; cause != null; cause = cause.getCause()) {
    if (cause instanceof SocketException || cause instanceof SocketTimeoutException
            || cause instanceof UnknownHostException
            || cause instanceof RestClientException rest && rest.getStatus() >= 500) {
        return true; // seek(where, undecodable.offset()), wait with the existing backoff, poll again
    }
}
```

`SocketTimeoutException` (a hanging registry) was not probed [ASSUMED]. A successful retry after `seek` to the same offset is [ASSUMED] until the integration test shows it.

### Recommended placement

| Unit | Where |
| ---- | ----- |
| Archive source (headers, `earliest`, own batch bound) | `adapters/inbound/kafka_stream.py` |
| Iceberg sink and maintenance statements (`.sql`) | new `adapters/outbound/iceberg_table.py` |
| Topic id and loss detection | an adapter (it imports `confluent_kafka`, which the core may not) |
| Catalog configuration | `adapters/spark_session.py` (shared by both entry points) |
| Upkeep entry point | a top-level module beside `__main__`; **add it to the import-linter layers**, the contract is `exhaustive = true` [VERIFIED: `pyproject.toml:58-64`]; new adapter modules also go into the "adapters are independent" list |
| Flag reader | ingest `adapters/inbound/` |

### Anti-patterns

- `foreachBatch` plus batch append for the archive (no replay check).
- A separate Spark process for the archive (a second JVM will not fit).
- Sharing the live query's 10,000-offset bound.
- SeaweedFS `mini` or its maintenance worker.
- Rate limiting in a new servlet filter: ADR-tech-0016 was written for state-changing Drill endpoints, and there are none. Record the proxy choice as an amendment.

## Don't Hand-Roll

| Problem | Do not build | Use | Why |
| ------- | ------------ | --- | --- |
| Exactly-once on restart | offset bookkeeping, dedup on write | Iceberg streaming sink plus Spark checkpoint | verified |
| Compaction, expiry, orphans | file rewriting | Iceberg Spark procedures | verified |
| Flag UI and storage | a toggle endpoint or file | Flipt plus OpenFeature | criterion 9 |
| TLS, renewal, rate limit | app code | Traefik's ACME and middlewares | standard |
| Loss detection | parsing checkpoint files | `StreamingQueryProgress` plus topic id | checkpoint format is internal |

## Common Pitfalls

1. **Expiry breaks replay protection.** Compaction puts `replace` snapshots without a query id on top; expiring their parents removes the only record of the last epoch. Keep `retain_last => 100`. Test: commit, delete the newest `commits/` file, run upkeep, restart, expect no duplicate; it must fail with `retain_last => 1`. [VERIFIED: probe, both directions]
2. **Silent loss after a wipe** (Pattern 3, case B). Test: recreate the topic with more records than before and expect all of them.
3. **Health listener masks or kills the live query** (Pattern 3).
4. **502/429/503 kills the page** (Pattern 6).
5. **Deploy and run scripts assume test mode** (Pattern 5).
6. **The hardening component skips CronJobs.** It selects `group: apps` and `kind: Kafka` [VERIFIED: `deploy/components/hardened-workload/baseline/kustomization.yaml:13-30`]; a CronJob is `batch` and its pod path is `spec.jobTemplate.spec.template.spec`. Extend the replacements.
7. **The memory cap is not a scheduling limit.** The kubelet sees the host's 16 GB, so a CronJob pod is admitted and the node container's cgroup OOM-kills something [ASSUMED mechanism]. Measure with the CronJob running beside the pipeline.
8. **Raising the cap touches three places:** `deploy.fish` hard-codes `6442450944` and `6g` [VERIFIED: `deploy.fish:113-114` by grep], `deploy/k3d/cluster.yaml:37` `serversMemory: 6g`, and the documents. No cluster recreate is needed, since deploy applies `docker update`.
9. **sqlfluff cannot parse `CALL`.** The gate step `sql-files` fails on it; a first line `-- noqa: disable=all` passes. Write `USING ICEBERG` and `DAYS (appended_time)` for `CREATE TABLE`. [VERIFIED: sqlfluff 4.6.0 with the repo config; that Spark accepts `DAYS (...)` is ASSUMED]
10. **A registry-outage test that passes on the old code.** The deserializer caches schema ids, so an outage after the first decode changes nothing. Start the consumer with the registry refusing connections (a small in-test TCP forwarder that can be closed and opened), produce, then open it. The existing case `record_afterForeignBytes_isStillPushed` guards the 404 skip [CITED: `VehicleReportConsumerIT.java:162-164`].
11. **The diagram's `linkStyle` counts arrows by position** (`linkStyle 17,18` and `0,1,2`) [VERIFIED: `docs/diagrams/system/position-flow.dfd.md:42,89-90`]; adding arrows for the flag service shifts them.
12. **Schema change and the archive** (Pattern 2, "every record").

## Code Examples

### Spark catalog configuration [VERIFIED: probe]

```python
conf = {
    "spark.sql.extensions": "org.apache.iceberg.spark.extensions.IcebergSparkSessionExtensions",
    "spark.sql.catalog.lake": "org.apache.iceberg.spark.SparkCatalog",
    "spark.sql.catalog.lake.type": "rest",
    "spark.sql.catalog.lake.uri": "http://seaweedfs:8181",
    "spark.sql.catalog.lake.warehouse": "s3://history",
    "spark.sql.catalog.lake.rest.auth.type": "sigv4",
    "spark.sql.catalog.lake.rest.signing-name": "s3",
    "spark.sql.catalog.lake.rest.signing-region": "us-east-1",
    "spark.sql.catalog.lake.rest.access-key-id": key,
    "spark.sql.catalog.lake.rest.secret-access-key": secret,
    "spark.sql.catalog.lake.io-impl": "org.apache.iceberg.aws.s3.S3FileIO",
    "spark.sql.catalog.lake.s3.endpoint": "http://seaweedfs:8333",
    "spark.sql.catalog.lake.s3.path-style-access": "true",
    "spark.sql.catalog.lake.s3.access-key-id": key,
    "spark.sql.catalog.lake.s3.secret-access-key": secret,
    "spark.sql.catalog.lake.client.region": "us-east-1",
}
```

### Streaming write [VERIFIED: probe]

```python
(
    frame.writeStream.format("iceberg")
    .outputMode("append")
    .option("checkpointLocation", checkpoint_for_topic_id)
    .option("fanout-enabled", "true")
    .trigger(processingTime=trigger_interval)
    .toTable("lake.history.positions")
)
```

### DuckDB read (SPIKE-05 second seam) [VERIFIED: probe, DuckDB 1.5.6]

```sql
INSTALL iceberg; LOAD iceberg; INSTALL httpfs; LOAD httpfs;
CREATE SECRET lake_catalog (TYPE ICEBERG, ENDPOINT 'http://<host>:8181', CLIENT_ID '<key>', CLIENT_SECRET '<secret>');
CREATE SECRET lake_s3 (TYPE S3, KEY_ID '<key>', SECRET '<secret>', ENDPOINT '<host>:8333', URL_STYLE 'path', USE_SSL false);
ATTACH 's3://history' AS lake (TYPE iceberg, SECRET lake_catalog, ENDPOINT 'http://<host>:8181');
SELECT count(*) FROM lake.history.positions;
```

### Dockerfile jars

Two more `ADD --checksum=sha256:... --chmod=644` lines in the `jars` stage, with the hashes in Standard Stack. The pruned jar set needed no other change for create, stream and the procedures. [VERIFIED: probe; the combined live plus archive run was not probed]

## Size and memory

### Disk [VERIFIED: DuckDB Parquet-zstd of 2,000,000 recorded reports; Iceberg's writer will differ somewhat]

| Layout | Bytes per row |
| ------ | ------------- |
| one minute of rows, arrival order | 24.9 |
| compacted, arrival order | 23.3 |
| compacted, sorted by vehicle and Event time | 13.9 |

At 810 reports/s that is about 1.6 GB a day, about 11 GB for 7 days (1,200/s: about 2.6 GB a day). This is well under the 6 GB a day estimate in CONTEXT.md and the 60 GB the Kafka volume sizing already reserves for Iceberg [VERIFIED by shell: `deploy/base/kafka/nodepool.yaml` comment]. The server has 257 GB free. Stop events are about 20/s and negligible. Start with bin-packing; a sort rewrite halves the size but needs more memory.

### Memory

One reading on 2026-12-12 at 20:26 UTC [VERIFIED: server]. Nonprod is in test mode, but at that moment a temporary relay was copying HSL's live feed into the test broker (20:21 to 20:27 UTC, for a screenshot), so this is a reading under live load, not an idle one. That explains the CPU figures below:

- Node container 4.58 GiB of 6 GiB; kubelet working set 4,695 MiB.
- Pod requests total 4,598 MiB, limits 5,866 MiB.
- Processor 1,277 MiB working set and 1.8 CPU cores of its 2; ingest 0.43 cores. Take an idle reading before the spike.

| Addition | Request / limit (proposed) | Expected use | Basis |
| -------- | -------------------------- | ------------ | ----- |
| SeaweedFS | 256 / 512 Mi | 70 MiB idle, 150 to 205 MiB after small writes | local probe |
| Flipt | 64 / 128 Mi | about 19 MiB | local probe |
| Processor, 2 more queries and Iceberg | 2 Gi to 3 Gi | +300 to 500 MiB | [ASSUMED]; SPIKE-06 passed at 1.32 to 1.34 GB with one query [CITED: SPIKE-06] |
| Upkeep CronJob | 1 Gi / 1.5 Gi | 0.6 to 0.9 GiB `memory.peak` on tiny data | local probe |

4,695 + 200 + 20 + 400 + 900 = 6,215 MiB, over the 6,144 MiB cap with no headroom left. **Expect to use D-04's 8 GiB.** This is an estimate; the spike decides.

## SPIKE-05: what to measure, before the archive query is written

Run it on the nonprod cluster beside the running pipeline, as SPIKE-06 did. Its replay method (recorded reports through the ingest's own code at 1,200/s) can be recovered with `git show b50bf18:scripts/spikes/<file>` [CITED: `docs/spikes/SPIKE-06-pyspark-live-cleaning.md`]. The query is throwaway. Record in `docs/spikes/`, with the decision rules written **before** the run (proposed values, [ASSUMED]):

| Measure | How | Proposed rule |
| ------- | --- | ------------- |
| Commit through the built-in catalog | stream both archive queries for 30 min; kill and restart once | any failed commit, gap or duplicate: try Lakekeeper |
| SeaweedFS memory | `memory.peak` and working set, during load and upkeep | at most 512 MiB, else Lakekeeper |
| Processor memory and CPU with 3 queries | same, plus CPU and throttling | peak at least 300 MiB under its limit |
| Live path | p95 `ingest_time` to clean append, against SPIKE-06's 4.0 to 4.4 s | at most 5.5 s, backlog not growing |
| Catch-up | restart after 10 minutes stopped | archive catches up, live latency holds |
| Upkeep beside the pipeline | compact a day-sized partition (generate about 70 M rows or scale down and extrapolate, saying which) | node peak under the cap with margin; else 8 GiB |
| DuckDB read | the SQL above through a port-forward | row count equals Spark's |
| Disk | bytes per row from the `files` table | recorded |
| Topic id and loss | recreate the spike topic under a running and a stopped query | loss logged in both |

## State of the Art

| Old | Current | Impact |
| --- | ------- | ------ |
| SeaweedFS wiki examples pin Iceberg 1.5.2 for Spark 3.5 | 1.12.0 on Spark 4.1 works | do not copy the wiki's versions |
| SeaweedFS catalog commits could lose an update | compare-and-swap since [PR 10775](https://github.com/seaweedfs/seaweedfs/pull/10775), 2026-08 | upkeep and streaming may commit concurrently |
| Flipt v1 with a database | v2, git-backed local storage | no database |

## Assumptions Log

| # | Claim | Risk if wrong |
| - | ----- | ------------- |
| A1 | Archive `maxOffsetsPerTrigger` about 500,000 fits the heap | archive lags or the JVM runs out of memory; spike |
| A2 | Memory additions (processor, CronJob) | cap or limits wrong; spike |
| A3 | `includeHeaders` column shape; `get(...)` needed for a missing header under ANSI mode | decode query fails; integration test |
| A4 | FAIR pools work from pyspark for streaming queries | live latency under archive load; spike |
| A5 | paho `disconnect` from the flag thread is safe | switch hangs; integration test |
| A6 | `kubectl get --raw` service proxy reaches Flipt; port-forward is good enough for the UI | D-06 check or UI access needs another route |
| A7 | Rate limit numbers | visitors or tests get 429 |
| A8 | Duck DNS record needs no updater; Traefik renews the certificate by itself | URL or certificate lapses |
| A9 | 128 MB compaction target; table property values | upkeep memory or metadata growth |
| A10 | Seek to the same offset retries deserialization | criterion 10 test fails, restart the consumer instead |
| A11 | The new images raise no new Trivy config finding (registry trust) | gate needs an entry |

## Open Questions (RESOLVED)

1. **HSL attribution on the public page.** RESOLVED: add it (CONTEXT D-13).
2. **Scan findings** (Iceberg runtime jar, Flipt, SeaweedFS 4.56). RESOLVED: the jar and Flipt findings are accepted with an expiry (CONTEXT D-14). SeaweedFS takes 4.57, which scans clean and passes the project's 7-day age rule from 2026-12-15; rerun the Spark probe on it inside the spike. No 4.56 finding is accepted.
3. **Duck DNS host name.** RESOLVED: `nonprod.hsl-rudvlad473.duckdns.org`, set to the server's address (D-15).
4. **Server changes** (two ports published to the internet by the serverlb, D-15). RESOLVED: D-09 decides exposure; the run itself is a checkpoint in plan 05-06.
5. **"7 days kept"**: RESOLVED: keep 7 complete days plus today (D-02); disk holds one day more.

## Environment Availability

| Dependency | Where | State | Fallback |
| ---------- | ----- | ----- | -------- |
| x86_64, 16 GB RAM, 8 CPUs, 257 GB free | server | present [VERIFIED] | - |
| Outbound to `mqtt.hsl.fi:1883` | server | reachable [VERIFIED] | - |
| Ports 80 and 443 | server | free, not published; a Docker-published port passes nftables | none; HTTP-01 needs 80 |
| `curl --haproxy-clientip` | server | present, 8.14.1 [VERIFIED] | - |
| Docker, about 4.7 GB free memory | dev machine | present [VERIFIED] | run one integration suite at a time |
| DuckDB 1.5.6 | dev machine | present [VERIFIED] | - |
| Duck DNS name | user | provided and resolving to the server [VERIFIED 2026-12-12] | - |

## Validation Architecture

### Test framework

| Property | Value |
| -------- | ----- |
| Frameworks | pytest 9.2.0 (processor, ingest), JUnit 5 (console-server), Vitest (client), Playwright (browser) |
| Quick run | `uv --directory services/refinement-processor run pytest` (likewise ingest); `./gradlew :console-server:test`; `pnpm --dir services/console-client run test` |
| Integration | `uv --directory services/<service> run pytest -m integration` (needs the built images) |
| Full | `mise run gate:full`, then `mise run gate:browser` where client, server or deploy changed |

[VERIFIED: Constitution Section 2 lines 118-132, `mise.toml`]

### Requirements to tests

| Req | Behaviour | Type | Exists |
| --- | --------- | ---- | ------ |
| HIST-01 | processor creates and writes the table through a real SeaweedFS | integration | no |
| HIST-02 | duplicates, late and undecodable records, and stop events, all land with topic id, partition, offset and `feed_source` | integration | no |
| HIST-04 | `pyspark` major.minor equals the runtime artifact's suffix, Spark jars equal `pyspark`, bundle equals runtime | unit | no |
| HIST-05 | kill and restart on the same checkpoint: rows equal distinct `(topic_id, partition, offset)` and none missing | integration | no |
| HIST-05/06 | replay after upkeep adds nothing (fails with `retain_last => 1`) | integration | no |
| D-12 | recreated topic is read in full and logged; trimmed offsets logged | integration and unit | no |
| HIST-06 | upkeep twice for one past date gives the same rows; older days gone, newer kept | integration | no |
| Crit. 8 | stream reopens after a non-200; page-load project passes against the public URL | Vitest, browser | no |
| Crit. 9 | ingest switches both ways, keeps mode when Flipt is down; `run` refuses with the flag on | integration; scripts by one violating and one clean run | no |
| Crit. 10 | record delivered after the registry returns; truncated record still skipped | JUnit integration and unit | partly |
| SPIKE-05 | measurement record | manual | no |

### Sampling rate

Per task the named test; per commit the touched suite and `gate:fast`; `gate:full` once at phase close.

### Wave 0 gaps

- [ ] SeaweedFS container fixture and bucket creation in the processor's `conftest.py` (the processor suite already needs about 2.5 GB).
- [ ] Trigger interval and catalog addresses settable by environment for tests.
- [ ] A TCP forwarder in console-server's test support for the registry outage.
- [ ] A stub OFREP server or a Flipt container for the ingest's flag tests.

## Security Domain

ASVS level 1, block on high [VERIFIED: `.planning/config.json`].

| Category | Applies | Control |
| -------- | ------- | ------- |
| V2 Authentication | no for visitors (D-09); yes for SeaweedFS | generated S3 keys in a Secret |
| V3 Session | no | no sessions |
| V4 Access control | yes | Traefik routes to `console-server` only; Flipt, broker, Prometheus reached through the tunnel (D-10); SeaweedFS internals bound to loopback |
| V5 Input validation | existing | live HSL messages go through the existing parsing and dead-letter path |
| V6 Cryptography | yes | Let's Encrypt; nothing hand-rolled |

| Threat | STRIDE | Mitigation |
| ------ | ------ | ---------- |
| Stream connections exhaust bandwidth or memory | Denial of service | per-address and global stream limits |
| Unauthenticated SeaweedFS filer or admin ports | Elevation, tampering | the bind flags above; never `mini` |
| Any pod can flip the flag (Flipt API has no auth here) | Tampering | ClusterIP only; accepted and recorded |
| Secrets in a public repository | Information disclosure | Secrets created at deploy; gitleaks; obviously fake test keys |
| Actuator exposed | Information disclosure | port 8081 stays ClusterIP; `/livez` and `/readyz` on the public port are harmless |

## Documents the phase changes

Constitution (test mode is now switchable, Section 6 ports and commands, a public URL, pins), `NONPROD.md`, `position-flow.dfd.md`, a note on ADR-tech-0005 from the spike, new or amended records for the flag service and the proxy limit (ADR-tech-0016), REQUIREMENTS HIST-06 `OPEN`, both service READMEs, `.planning` todos of 2026-12-10. The statement that the live HSL feed waits for a prod environment (Constitution cautions, `NONPROD.md` "Deferred") is replaced by criterion 9.

## Sources

### Primary

- Local probes, 2026-12-12: processor image with Iceberg 1.12.0 against SeaweedFS 4.56; Kafka wipe and trim; Flipt v1.62.1 and v2.14.2 with the OpenFeature provider; Confluent 8.4.1 deserializer; Parquet size; trivy scans; sqlfluff.
- apache/iceberg `apache-iceberg-1.12.0` `SparkWrite.java`.
- Context7: `/websites/iceberg_apache`, `/seaweedfs/seaweedfs`, `/websites/flipt_io`, `/websites/spark_apache`, `/websites/nginx_en`; for the front (D-15), `/traefik/traefik`.
- traefik/traefik at v3.8.1 and k3d-io/k3d at v5.9.0 (source files named in Pattern 6).
- Maven Central, PyPI, Docker Hub and GitHub release APIs.

### Secondary

- https://github.com/seaweedfs/seaweedfs/wiki (Spark, DuckDB, maintenance, weed mini pages)
- https://docs.flipt.io/v2/licensing
- https://html.spec.whatwg.org/multipage/server-sent-events.html
- https://letsencrypt.org/docs/rate-limits/
- https://www.hsl.fi/en/hsl/open-data

## Metadata

**Confidence:** stack and seams HIGH (run locally, not on the server); restart and loss behaviour HIGH (reproduced); public front MEDIUM (documentation, source and a read of the server's proxy; nothing of it run); memory LOW to MEDIUM (estimate from one server reading and small local runs).

**Valid until:** about 2026-12-26 for versions and scan results; the behaviour findings hold while the pins hold.
