# Answer a past moment from a DuckDB reader of the lake, and the newest ones from console-server's buffer

Status: accepted 2026-12-23. Phase 6 decisions D-17 to D-20, made by the user on 2026-12-21, and the user's decisions of 2026-12-22 ([C-046](../../spikes/C-046-history-read-path.md), "Decisions after the rework"). The numbers are those of C-046, "Settings after the rework" and "Decisions after the rework"; a rule that was not read again keeps its reading of the first run.

## Context

The time cursor needs the cleaned picture at a past moment. `refinement-processor` cleans a range on request and hands it over, `console-server` never reads the lake, and no cleaned history is stored (PLAN-01). The lake lags the feed: the newest `ingest_time` in the history was 42,129 ms old at p50 and 72,595 ms at p99 (C-046 rule 7). The live buffer of `console-server` keeps 180 s today.

## Considered Options

- **A history reader with DuckDB and the live cleaning rules, in its own Deployment, answering `console-server` over HTTP (chosen, D-18).** Pros: the live rules, and no Spark beside the live query. Cons: a second reader of the lake, a new dependency with its extensions baked into the image, and memory on each node. Its first version missed the time target at p95 40,174 ms and was reworked (C-046 rule 1).
- **The same inside the live Spark job (`collect()` and `decide`).** Not taken: about 6 s on a developer machine, on the 2 task slots the live query uses, and a failure or an OOM there would stop live cleaning. Spark's batch `transformWithState` was ruled out by its 19 to 21 s.
- **A Clean topic kept for 7 days, read by `console-server` by timestamp.** Not taken (D-20): it stores cleaned history, against the user's decision of 2026-12-12; the lake would lose its only reader; the topic's `retention.bytes` would have to rise; about 26 GB of disk for 7 days (inference, not measured).
- **No answer for the newest moments: the cursor jumps to the newest recorded one.** Not taken (D-17): a step 10 s back from live would land up to about a minute back.

The local readings behind the first three are in [06-RESEARCH.md](../../../.planning/phases/06-history-in-the-ui/06-RESEARCH.md), "The options".

## Decision

**The reader.** `python -m refinement_processor.history_reader` in `refinement-processor`'s image runs as its own Deployment, `history-reader`, with no Spark. It reads the lake with DuckDB 1.5.6 and its `iceberg`, `httpfs` and `avro` extensions, baked into the image by checksum, and serves FastAPI under uvicorn on a ClusterIP Service that only `console-server` reaches (D-18, D-19, D-22).

**Cleaning.** A moment is cleaned by the rules of `decide`, written a second time as one loop that a test holds equal to `decide` ([C-046](../../spikes/C-046-history-read-path.md), "The loop against `decide`"; plan 06-09). The rows are ordered by `(operator_id, vehicle_number)`, then by `appended_time` and `kafka_offset`, and one Vehicle's state is held in local variables. The rows leave DuckDB as numpy column arrays and become Python objects 20,000 at a time (C-046, "What was tried on this machine first"). A report the live path would drop as ingested over 180 s after its Event time is dropped here too (D-02). A row with a null `event_time` is skipped, as the live path skips an undecodable record (D-18). No row is filtered or labelled by `feed_source` (D-03).

**Read window.** For a moment T, `ingest_time` in [T minus the 180 s trail minus 60 s of warm-up, T plus 60 s of look-ahead]. The look-ahead is C-046 rule 8's (99.951% of reports within 60 s); the warm-up is from 06-RESEARCH.md, "Warm-up needed for a windowed clean", and was not measured again. Partitions are pruned by a lower bound on `appended_time` 10 s before the window's start, with no tight upper bound on it (06-RESEARCH.md, Pitfall 2: the archive can append a row long after it was ingested).

**Answer.** The shape of the live backlog frame: Vehicles with points thinned to the live buffer's spacing (3 s) and count (300), the halts running at T and the halts that ended within the trail before T, of listed Vehicles only. The halts are paired in the query from the stop events of the 60 minutes before T. That look-back is the user's value of 2026-12-22, in place of the 1,710 minutes C-046 rule 13 gave. **A halt that began more than 60 minutes before T is missing from the answer.**

**Age limit of a past moment,** the same for the reader and for `console-server`'s buffer:

1. The reports that count are the kept ones whose capped Event time is at or before T.
2. The reference is the newest Ingest time at or before T among them (user, 2026-12-22), or T itself when all of them were ingested after T.
3. A Vehicle's own time is the newest Ingest time of its reports, set back to the reference when it is later.
4. The Vehicle is left out when its time is more than `[vehicle] age_limit_seconds` (30 s) before the reference.

So a report ingested after T cannot move the reference. C-046 read a moment with 672 reporting Vehicles answered with 4 because one did. A Vehicle known only from late reports stays in the picture, which is what the look-ahead is for. The answer carries the time as set back, never one after T: the browser's store drops silent Vehicles by the same comparison and would repeat the fault. The buffer keeps a point at most every 3 s, so a Vehicle's time there can be up to 3 s older than the reader's.

**Capacity.**

- **Concurrency: 1.** Two at once read p95 8,260 ms against a limit of 8.0 s (C-046 rule 2). A request past it gets 503 with `Retry-After` at once.
- **Gap requests: 4 at a time,** counted apart from the moments. Each one sorts every bucket of the history (10 ms over 8 days, plan 06-11), and without a bound a burst of them queues ahead of the moments. A request past it is refused the same way.
- **CPU: request 500m, limit 2** (C-046 rule 1: at a limit of 1 the p95 was 6,279 ms). Rule 4 read the live path's p95 1,102 ms higher with requests at 2; the user treats that miss as noise, so **a slowdown of the live path of up to about 1 s is not excluded.**
- **Memory: request and limit 896 MiB** (C-046 rule 3). The readings come from a harness with no web server.
- **Past moments in `console-server`: 4 at a time,** counted until the body is written; a request past it gets 503 with `Retry-After`. The reader's concurrency does not bound them, since a moment the buffer covers never reaches the reader. One answer at 80,520 points (1,342 Vehicles) was 3.4 MB of JSON and held 9.6 MiB of heap, and at a heap of 307 MiB with only the buffer in it, 20 held answers caused no `OutOfMemoryError` and 30 caused 2 (the phase 6 code review, 2026-12-25; a harness over the built classes, not the running service). Four hold 38 MiB, an eighth of the heap. One visitor may hold 1 of them ([ADR-tech-0016](0016-abuse-protection-bucket4j.md#amendment-2026-12-14-the-limits-are-traefik-middlewares)). Should the JVM run out of heap all the same, it exits and is restarted.
- **A place is not held for ever.** Tomcat's write timeout (60 s, its default) restarts after any progress, so a client that reads a little now and then never meets it (measured 2026-12-25 with the timeout at 2 s: still held after 5 s). `console-server` therefore fails a write made more than 30 s after the body's first byte and closes the connection, so the part sent does not pass for the whole answer. That check runs between writes, so one already blocked goes on until it progresses or meets Tomcat's timeout. Traefik bounds the whole request on the lookup route at 60 s (`respondingTimeouts.writeTimeout`), the reader's up to 32 s included: with the pinned 3.8.2 a slowly read answer was cut at 60.0 s (2026-12-25). Four or more addresses that keep asking can still keep every place taken.

**What the 5 s target covers.** A day that the sorted compaction of plan 06-15 has rewritten: p95 4,335 ms at a CPU limit of 2 (C-046 rule 1). The 60 moments requested during rule 4's window read p95 5,097 ms, so the margin is thin. A moment of the current day may take longer (p95 6,745 ms; user, 2026-12-22), as may a day compacted before the sort was released, until the upkeep deletes it.

**`console-server`'s call to the reader.** Connect timeout 2 s, read timeout 30 s. Both are this ADR's own choice, not readings. The read timeout lies above the slowest p95 the reworked path read (15,652 ms, during the sorted compaction at a CPU limit of 1; C-046 rule 14). A timeout is answered as the reader's own refusal is, 503 with `Retry-After`.

**Reach.** The history starts at the later of the first recorded report and seven days before now (`[history] days`). The reader answers 404 before it.

**Gaps (D-06).** A stretch longer than 60 s with no ingested report (C-046 rule 9), found from 10 s `ingest_time` buckets that the reader scans at start (C-046 rule 10) and refreshes from newly appended rows.

**Newest moments (D-17).** `console-server` keeps cleaned positions and halts for 270 s instead of 180 s: the trail, plus the lake lag's p99, plus the 10 s at which the reader refreshes its newest recorded moment (a choice, not a reading), rounded up to 30 s (C-046 rule 7). This retention is a new setting apart from the backlog frame's window, which stays 180 s, so the page is unchanged. The Kafka replay after a restart starts at the retention, not the window.

- A moment the buffer covers is answered from it, every other one from the reader, at one boundary.
- The buffer covers T when T is at most its newest Event time, and T minus the trail is at least both the oldest Ingest time it was given since start and its newest Event time minus the retention. It is the Ingest time because one late report carries an old Event time.
- The buffer covers nothing while a replay runs, and a rebuilt consumer starts its coverage over: until then one partition's old reports can be in and another's not, and a replay that timed out leaves a hole (plan 06-12, 2026-12-25). Those moments go to the reader.
- A moment neither source covers gets 503 with `Retry-After`.
- The buffer keeps what the age limit needs (plan 06-08) and every halt that ended within the retention (06-PATTERNS.md, finding 4).

**No band between the two sources in normal operation** (no longer so since [the amendment of 2026-12-26](#amendment-2026-12-26-the-reader-answers-only-complete-moments)). The retention minus the trail (270 - 180 = 90 s) is at least the lake's lag plus the time the reader's newest recorded moment can be stale (72.6 + 10 = 82.6 s), so the oldest moment the buffer covers is at or before the newest the reader answers. Outside normal operation the band between them answers 503 with `Retry-After`:

- an archive that is catching up,
- the upkeep running,
- a restart whose replay read nothing,
- a lake lag past C-046's p99.

**Restart limit of halts.** After a `console-server` restart the replay starts at the retention. A halt whose arrival is older than the replay's start and whose departure is replayed gives no ended halt, so a moment the buffer covers lacks that ring until the retention has passed since that departure. Plan 06-10 pins this with a case and plan 06-14 puts it to the user.

**Helsinki time.** `console-server` takes an instant or a Helsinki local date and time, and resolves the second with `java.time` (PLAN-01).

**Hand-off contract.** `contracts/snapshot.schema.json` and `contracts/recording-history.schema.json`, used by both hops.

**`console-server` never reads the lake.** An `ArchitectureTest` rule, added in plan 06-07, fails the build when `console-server` depends on DuckDB, Iceberg, Parquet, Hadoop or the AWS SDK.

## Consequences

- The lake has a second reader, and each node carries its memory.
- **C-046 rule 6 is missed:** the reader's 896 MiB with prod's recorded peak is 876,268,749 bytes over the line, and that peak without any reader leaves 60 MiB under it. Any push of this repository to `main` releases to prod, so **nothing of this phase is pushed until the reader fits prod's memory** (user, 2026-12-22).
- The nightly upkeep has to sort, which needs a larger `/tmp` volume and more time (plan 06-15).
- A past picture is not the live one report for report. A clean that starts 60 s before the trail can keep another repeat of a standing position than the live path kept (06-RESEARCH.md, "Warm-up needed for a windowed clean"), so no test asserts that they are equal.
- The cleaning rule is written twice. A change to `decide` has to reach the loop, and the comparison test fails until it does.
- The boundary between `console-server` and the processor is tested in the processor's integration suite (PLAN-05).
- Not decided here: compression of the answer and the client's use of it, which belong to Phase 06.1.

Sources:
- [C-046](../../spikes/C-046-history-read-path.md): the rules, both runs and the user's decisions.
- `.planning/phases/06-history-in-the-ui/06-CONTEXT.md`: D-02, D-03, D-06 and D-17 to D-22 (this repository).
- `.planning/phases/06-history-in-the-ui/06-RESEARCH.md`: "The options", "How far back", "Warm-up needed for a windowed clean", "Read window" and "Gaps" (this repository).
- `.planning/phases/06-history-in-the-ui/06-PATTERNS.md`: "Findings that change the plan", 3 to 6 (this repository).

## Amendment 2026-12-26: the reader answers only complete moments

The reader answered a moment T as soon as it had a report ingested at T or later, while the picture reads reports ingested up to T plus the look-ahead. The archive commits once a minute, so such an answer could lack reports, and the console asks an answered moment once. Seen on nonprod.

**The newest moment the reader answers,** its `recorded_until`, is now the newest Ingest time it has recorded less the look-ahead (60 s). A later moment gets 503 with `Retry-After`.

**The band.** The retention minus the trail would have to be at least the lake's lag, the reader's staleness and the look-ahead (72.6 + 10 + 60 = 142.6 s), and it is 90 s. With the lag of C-046 rule 7 (p50 42 s, p99 73 s) a moment from 90 s to about 2 minutes behind the newest report, at worst about 143 s, can be refused until the next archive commit. This is arithmetic from that rule's readings, not a reading of this change. A retention of 330 s would close the band; it is not taken, since `console-server`'s heap at it is not measured.

**A quiet feed.** The newest 60 s recorded before it are not answered by the reader until a later report is archived. The buffer keeps 90 s behind its newest Event time, so it answers them, unless `console-server` was restarted meanwhile.
