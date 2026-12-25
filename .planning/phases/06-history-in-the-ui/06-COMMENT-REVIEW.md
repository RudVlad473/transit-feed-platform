# Phase 6 comment review

Scope: comments added or edited between `56727e13~1` and `HEAD` (`5a8de252`), `.planning/` excluded. Rubric: the `review-comments` skill. Report only, no code was changed and nothing was applied.

## Coverage

| Part | Graded | How |
| --- | --- | --- |
| Scanned by the skill (Java, Python, TypeScript, YAML, Dockerfile and the other parsed formats) | 415 of 415 units (of 917 enumerated in the touched files; the other 502 were not added or edited) | two subagents on the `sonnet` alias, verdicts recorded in the skill's ledger |
| Fish, SQL, TOML (the scan has no parser for them) | 81 of 81 comment blocks holding an added line | by hand, `claude-sonnet-5-6`; blocks were listed by a line filter, not by the scan, and are not in the ledger |

- `description =` strings in `mise.toml` are not comments and were not graded.
- The skill grades whether a comment should exist and how it is shaped. It does not check that a comment is true. The three false ones below were noticed along the way, so others may remain.
- The graders' verdicts were read through (every delete, rewrite and to-TODO); the 288 `keep` verdicts were not re-checked, apart from a search for planning identifiers.

## Totals

| Part | keep | rewrite | delete | to-TODO | decision-record |
| --- | --- | --- | --- | --- | --- |
| Scanned (415) | 288 | 61 | 36 | 5 | 25 |
| Fish, SQL, TOML (81) | 67 | 14 | 0 | 0 | not split out |

## Comments that are false as written (fix first)

Each was checked against the source.

1. `services/refinement-processor/src/refinement_processor/domain/tests/unit/test_past_moment.py:180`: names `"01216"` as another operator's vehicle; the case has no `01216`, the other operator's vehicle is `"A"`.
2. `services/console-server/src/test/java/dev/transitfeed/console/application/HaltedVehiclesBufferTest.java:320`: says "three minutes and a half before"; the position is at 17:57:30, two and a half minutes before `SIX`.
3. `services/refinement-processor/src/refinement_processor/settings.py:1`: says `Settings` is read once in `__main__`; `history_reader.py` and `upkeep.py` read it too.

All three have a replacement in the findings below.

## Reasons repeated across comments

State each once. Where a finding below already does that for a comment, apply the finding.

- "The older path goes after one release": `ServerTimeController`, `VehicleStreamController`, the nonprod `ingressroute.yaml` and `ArchitectureTest.RELEASED_PATHS`. The graders found no tracked item for it, so the TODOs proposed here point at `RELEASED_PATHS`, and the one on `RELEASED_PATHS` has no link. File an item and link it.
- "One cursor per call": three docstrings in `history_rows.py`.
- "Only console-server may reach the history reader": its NetworkPolicy, its Service and the `history_api.py` docstring.
- Node readings cover the whole server: `node-exporter/deployment.yaml` and `prometheus.yml`.
- The same test docstring in both history controller tests, and the halt sweep comment in both broadcaster tests.
- "DuckDB's dialect: sqlfluff here is set to Spark's and cannot parse it": seven SQL files (see the Fish, SQL and TOML findings).

## Open points the graders could not verify

- `past_moment.py:11` says "C-046 measured tuples"; a search of `docs/spikes/C-046-history-read-path.md` for "tuple" found nothing.
- `application/ports/outbound.py`, `FetchIngestBucketsPort`: "positions appended after it" was kept, but the implementation also re-reads a 10 s slack before that time.

## Findings: Fish, SQL and TOML

Paths are from the repository root; SQL files without a path are in `services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/`.

### `project.toml:30`: rewrite, rule 0

Test: `plan 06-08` resolves only in the planning tree.

```toml
# The least time between two kept points of a trail, in seconds; the history reader thins a past moment
# by it. It equals console-server's default of platform.backlog.min-point-spacing (ADR 0009), which
# BacklogSettingsTest holds.
```

### `project.toml:71`: rewrite, rule 0

Test: `06-RESEARCH.md` is a planning file.

```toml
# How long before the trail the history reader starts cleaning, in seconds, so the rules have state when the
# trail begins. A value used by both C-046 runs and not measured since.
```

### `project.toml:88` (the `[vehicle] age_limit_seconds` comment): rewrite, rules 0 and 3

Test: `SERVE-08`, `D-08` and `Phase 7` are planning tokens, and the tuning is future work. Link a tracked item in the `TODO`.

```toml
# The Vehicle age at which the console takes a Vehicle off the map, measured behind the newest Ingest time of
# any Vehicle. A past moment is held to the same limit, measured from the newest Ingest time at or before it
# (ADR-tech-0023).
# TODO: tune; an assumption, about 3 times the longest gap between two reports of one Vehicle in one sample
# (11.89 s, [playhead]).
```

### `attach_lake.sql:19`: rewrite, rule 0

Test: `06-RESEARCH.md, Pitfall 4` is a planning reference. The rest of the block is kept.

```sql
-- The catalog vends no credentials, and signing its requests with SigV4 fails against SeaweedFS, so it
-- takes the two keys as client credentials.
```

### `position_rows.sql:3`: rewrite, rule 0

Test: `06-RESEARCH.md, Pitfall 2` is a planning reference.

```sql
-- The positions of one window of Ingest times, in the column order of PositionRow. The bound on
-- appended_time prunes partitions; there is no upper one, since a stopped processor appends rows
-- hours after they were ingested.
```

### `halt_rows.sql:3`: rewrite, rule 7

Test: "(60 minutes)" copies `[history] halt_lookback_seconds`.

```sql
-- The halts at a moment T: those running at T and those that ended in the trail before it, each
-- placed at its arrival. They are paired here, not in Python: the stop events of the look-back
-- never become Python objects (C-046).
```

### `set_row_group_size.sql:2`: rewrite, rules 1 and 7

Test: "4194304 bytes is 4 MiB" repeats the value below. Lines 4 and 5 are kept.

```sql
-- A small row group, so a moment's read window takes few bytes of the day sorted by
-- compact_day.sql (docs/spikes/C-046-history-read-path.md, "What changes").
```

### The sqlfluff reason, six files: rewrite, repeated reason

`scripts/cluster/inspect/history.sql:2`, `halt_rows.sql:2`, `ingest_buckets.sql:2`, `position_rows.sql:2`, `set_row_group_size.sql:2`, `tests/unit/history_tables.sql:2`.

Delete the "DuckDB's dialect: ..." line and keep `-- noqa: disable=all`. Keep the sentence once, in `attach_lake.sql:2` (or beside `shared/configs/python/.sqlfluff`).

### `scripts/cluster/lifecycle/upkeep.fish:13`: rewrite, rule 7

Test: "7 days" and "10860 s" copy `ttlSecondsAfterFinished` and `cluster_upkeep_wait_limit`. Change only these two sentences of the header.

```fish
# refused meanwhile. The Job is left in the cluster until its ttlSecondsAfterFinished, named
# history-upkeep-rerun-<date>-<epoch seconds>. The status is 0 when the Job completed, 1 when it
# failed, when the wait ran out (a minute past the Job's activeDeadlineSeconds; the Job is left
# running) or when the setup failed. The Job's log is the output; the script's own messages go to stderr.
```

### `scripts/checks/gate.fish:613`: rewrite, rule 7

Test: it lists the rules `sgconfig.yml` holds; adding one makes it wrong.

```fish
# The ast-grep rules (sgconfig.yml) over every Python file. A run that found no Python file is a
# failure, not a pass.
```

### `scripts/cluster/lifecycle/history_store.fish:3`: rewrite, rule 7

Test: it lists which workloads read each Secret. The "Tried" paragraphs below are kept.

```fish
# seaweedfs-credentials is the admin's; history-reader-credentials is the identity `history-reader`'s
# (deploy/base/seaweedfs/s3.json). Made before the store starts, so no key is ever in a manifest or a
# release.
```

### `services/hfp-feed-ingest/pyproject.toml:85`: rewrite, rule 7

Test: it lists the entries below it, and "the first two" breaks when the order changes.

```toml
# Neither a layer nor part of the core. The contract "the leaf modules import no adapter" keeps the
# settings and the log line off the adapters.
```

The "Tried" and "Not tried" paragraphs in the Fish headers were kept: the Constitution asks a script's header to name what was tried.

## Findings: scanned files

Every `delete`, `rewrite` and `to-TODO` from the ledger. A replacement is shown without the indentation of its place.

### `deploy/base/prometheus/prometheus.yml:27`: rewrite, rule 7

Test: the metric names are the keep list of the job; adding a series would falsify the comment

Replace with:

````text
# The processor's own series, through the ClusterIP Service of its health port. The client library's
# _created series and the process metrics are not kept: nothing reads them.
````

### `deploy/base/refinement-processor/deployment-history-reader.yaml:57`: rewrite, rule 7

Test: the CPU limit and 896 MiB copy the resources block below; only the source and what was not measured remain

Replace with:

````text
# Sizing: ADR-tech-0023, "Capacity" (from C-046, "Settings after the rework" and "Decisions after the
# rework"). Not measured: the readings came from a harness with no web server that neither scanned the
# history for gaps nor refreshed them.
````

### `deploy/base/refinement-processor/deployment-history-reader.yaml:68`: rewrite, rule 7

Test: the failure threshold and period copy the probe's own fields

Replace with:

````text
# Ready once the lake is attached and its whole history scanned once for gaps, so the failure budget is
# generous: C-046 rule 10 read 6,681 ms for a day of 68.4 million rows, about 53 s for 8 days, and
# prod's days are larger. Liveness waits for this probe.
````

### `deploy/base/refinement-processor/networkpolicy-history-reader.yaml:1`: rewrite, rule 7

Test: 'as the processor's is' only asserts similarity to a sibling

Replace with:

````text
# Who may reach the history reader, which can read the whole history store: console-server's pods
# alone on the API's port. The health port stays open to the kubelet and to a scraper.
````

### `deploy/base/seaweedfs/networkpolicy.yaml:1`: rewrite, rule 7

Test: the summary copies the port numbers and caller list of the policy below

Replace with:

````text
# Only the pods given keys to the store reach it.
#
# -s3.ip.bind also opens the S3 gateway's gRPC on the pod's address, so that port is left closed to
# every pod: SeaweedFS 4.57 has no flag that binds it apart, and its admin calls refuse a remote caller
# only while no signing key is set.
#
# The namespace also holds the internet-facing console-server. The kubelet's probes of this pod come
# from its node, which a policy cannot block.
````

### `deploy/overlays/nonprod/4-front/ingressroute.yaml:1`: to-TODO, rule 3

Test: 'the older path goes after one release' is future work inside an otherwise sound record of observed Traefik behaviour

Replace with:

````text
# nonprod's public routes, to console-server only (the gate holds that). No buffering or compression
# middleware: Traefik passes an event stream on as it is written.
# One stream rule for both paths, so they share the caps.
# TODO: RELEASED_PATHS in console-server's ArchitectureTest - drop the older path after the first
# release that serves the new one.
# The other rule refuses `;` (console-server ignores it, 2026-12-14) and `%3A` (console-server
# decodes it to `:`, Traefik does not, 2026-12-25): either would reach the stream past the caps.
````

### `deploy/overlays/prod/5-front/ingressroute.yaml:1`: rewrite, rule 7

Test: lists the topics the other file's comment covers; a change there falsifies the list

Replace with:

````text
# prod's public routes, the same as nonprod's but for the host. The reasons for each rule are in
# deploy/overlays/nonprod/4-front/ingressroute.yaml.
````

### `services/console-server/build.gradle.kts:16`: to-TODO, rule 3

Test: 'drop this once a Boot release manages 11.0.29' is a task with a trigger

Replace with:

````text
// TODO: https://www.cve.org/CVERecord?id=CVE-2026-118028 - Spring Boot 4.2.0 manages Tomcat 11.0.27;
// drop this override once a Boot release manages 11.0.29 or later.
````

### `services/console-server/src/main/java/dev/transitfeed/console/adapter/inbound/web/ServerTimeController.java:21`: to-TODO, rule 3

Test: 'it goes after one release' is future work

Replace with:

````text
// TODO: RELEASED_PATHS in ArchitectureTest - remove the second path, asked for by tabs opened before the
// rename, after the first release that serves the new one.
````

### `services/console-server/src/main/java/dev/transitfeed/console/adapter/inbound/web/records/MomentEndedHaltRecord.java:7`: delete, rule 1

Test: 'One ended halt of the answer' restates the record name

Delete:

````text
/** One ended halt of the answer. */
````

### `services/console-server/src/main/java/dev/transitfeed/console/adapter/inbound/web/records/MomentHaltRecord.java:8`: delete, rule 1

Test: 'One halted Vehicle of the answer' restates the record name

Delete:

````text
/** One halted Vehicle of the answer. */
````

### `services/console-server/src/main/java/dev/transitfeed/console/adapter/inbound/web/records/RecordingGapResponseRecord.java:7`: delete, rule 1

Test: 'One gap of the answer' restates the record name

Delete:

````text
/** One gap of the answer. */
````

### `services/console-server/src/main/java/dev/transitfeed/console/adapter/outbound/history/records/ReaderEndedHaltRecord.java:8`: delete, rule 1

Test: restates the record name

Delete:

````text
/** One ended halt of the reader's answer. */
````

### `services/console-server/src/main/java/dev/transitfeed/console/adapter/outbound/history/records/ReaderGapRecord.java:8`: delete, rule 1

Test: restates the record name

Delete:

````text
/** One gap of the reader's answer. */
````

### `services/console-server/src/main/java/dev/transitfeed/console/adapter/outbound/history/records/ReaderHaltRecord.java:8`: delete, rule 1

Test: restates the record name

Delete:

````text
/** One halted Vehicle of the reader's answer. */
````

### `services/console-server/src/main/java/dev/transitfeed/console/adapter/outbound/stream/VehicleStreamController.java:24`: to-TODO, rule 3

Test: 'it goes after one release' is future work

Replace with:

````text
// TODO: RELEASED_PATHS in ArchitectureTest - remove the second path, asked for by tabs opened before the
// rename, after the first release that serves the new one.
````

### `services/console-server/src/main/java/dev/transitfeed/console/adapter/outbound/stream/records/BacklogEndedHaltRecord.java:7`: delete, rule 1

Test: restates the record name

Delete:

````text
/** One ended halt of the backlog frame. */
````

### `services/console-server/src/main/java/dev/transitfeed/console/adapter/outbound/stream/records/VehicleBacklogEventRecord.java:9`: rewrite, rule 7

Test: lists the frame's members, which the record components and the schema already hold

Replace with:

````text
/**
 * The backlog frame of contracts/vehicle-backlog-event.schema.json, field for field, sent once as the
 * first event of a connection.
 */
````

### `services/console-server/src/main/java/dev/transitfeed/console/application/HaltedVehiclesBuffer.java:20`: rewrite, rule 4

Test: seven lines with no one-line summary

Replace with:

````text
/**
 * The running and past halts of every Vehicle, paired as the history reader's halt_rows.sql does.
 *
 * <p>A stop event counts only when newer than every earlier one of its Vehicle, an Arrival begins a
 * halt and the next counted event closes it. A closed halt is dropped once older than the retention, a
 * Vehicle only by its silence, so a halt longer than the retention survives. Event times are not
 * bounded here: one far in the future empties the buffer. Not thread-safe: the caller serialises.
 */
````

### `services/console-server/src/main/java/dev/transitfeed/console/application/RecentPositionsBuffer.java:15`: rewrite, rule 4

Test: seven lines with no one-line summary

Replace with:

````text
/**
 * The recent positions of every Vehicle, bounded so memory follows the Vehicles recently seen.
 *
 * <p>Bounds are time, points per Vehicle and silence. The live snapshot reads the last window, and so
 * does a past moment that {@link #covers} it. One point is kept per spacing, so at a past moment an
 * Ingest time can be that much older than the history reader's (ADR-tech-0023).
 * Not thread-safe: the caller serialises {@link #add} and every read.
 */
````

### `services/console-server/src/main/java/dev/transitfeed/console/application/RecentPositionsBuffer.java:78`: delete, rule 1

Test: restates replayFinished and its one assignment

Delete:

````text
/** The replay begun last has been read whole. */
````

### `services/console-server/src/main/java/dev/transitfeed/console/application/VehicleTrailBuffer.java:13`: rewrite, rule 4

Test: two-line first sentence that lists held fields, so no one-line summary

Replace with:

````text
/**
 * The kept points of one Vehicle, oldest first, bounded by time and by count.
 *
 * <p>The Mode is that of the newest kept report, the Ingest time the newest of any report. Points are
 * kept for the retention; a snapshot reads at most a window of them. Not thread-safe:
 * {@link RecentPositionsBuffer}'s caller serialises.
 */
````

### `services/console-server/src/main/java/dev/transitfeed/console/application/port/inbound/ReadHistoryGapsPort.java:6`: delete, rule 1

Test: restates the port's name

Delete:

````text
/** What a caller can ask about the extent of the history. */
````

### `services/console-server/src/main/java/dev/transitfeed/console/application/port/inbound/ReadHistoryMomentPort.java:8`: delete, rule 1

Test: restates the port's name and signature

Delete:

````text
/** What a driving adapter asks for: the picture at one past moment. */
````

### `services/console-server/src/main/java/dev/transitfeed/console/application/port/outbound/FetchHistoryGapsPort.java:6`: delete, rule 1

Test: restates the port's name and signature

Delete:

````text
/** What a use case needs from outside: the recorded history's bounds and gaps. */
````

### `services/console-server/src/main/java/dev/transitfeed/console/application/port/outbound/FetchHistoryMomentPort.java:8`: delete, rule 1

Test: restates the port's name and signature

Delete:

````text
/** What a use case needs from outside: the picture at one past moment, from whoever keeps the history. */
````

### `services/console-server/src/main/java/dev/transitfeed/console/application/records/BacklogSnapshotRecord.java:5`: rewrite, rule 7

Test: lists the record's components; only the window bound on ended halts is not in them

Replace with:

````text
/** What an attaching viewer is given; ended halts reach back one window before the newest Event time. */
````

### `services/console-server/src/main/java/dev/transitfeed/console/application/records/HeldHaltRecord.java:9`: rewrite, rule 4

Test: seven lines and the first sentence runs over two, so no one-line summary

Replace with:

````text
/**
 * One halt of one Vehicle: its Arrival and the stop event that closed it, null while it runs.
 *
 * <p>A Departure ends the halt. A later Arrival replaces it: it ran until then and did not end. A halt
 * whose Arrival carries no coordinates cannot be placed and is never answered.
 */
````

### `services/console-server/src/main/java/dev/transitfeed/console/application/records/HeldStopEventRecord.java:6`: rewrite, rule 7

Test: lists the record's components; only two facts are not in the names

Replace with:

````text
/** What is held of one Vehicle: anything heard from it counts as heard, and halts are newest last. */
````

### `services/console-server/src/main/java/dev/transitfeed/console/application/records/HistoryMomentRecord.java:6`: rewrite, rule 7

Test: lists the record's components after the summary

Replace with:

````text
/** The picture at one past moment. */
````

### `services/console-server/src/main/java/dev/transitfeed/console/config/records/BacklogSettingsRecord.java:8`: rewrite, rule 4

Test: seven lines with no one-line summary, and decorative {@code} markup

Replace with:

````text
/**
 * Recent positions for the live backlog frame and the newest past moments.
 *
 * <p>window: what an opening connection gets and how far a past trail reaches. retention: how long
 * points and halts are kept and replayed after a restart (ADR-tech-0023: window + p99 lake lag
 * 72,595 ms (C-046 rule 7) + 10 s reader refresh, rounded up to 30 s). minPointSpacing: least time
 * between kept points (0s keeps all). maxHeldPoints: points held by opening connections before a 503.
 * vehicleAgeLimit: past moments only. Defaults and project.toml bounds: ADR 0009.
 */
````

### `services/console-server/src/test/java/dev/transitfeed/console/ArchitectureTest.java:39`: rewrite, rule 8

Test: {@code :verb} wraps plain text that needs no markup

Replace with:

````text
/** camelCase segments or path variables, the last with a custom method's :verb or without. */
````

### `services/console-server/src/test/java/dev/transitfeed/console/ArchitectureTest.java:43`: to-TODO, rule 3

Test: 'they leave with their mappings' is pending removal work

Replace with:

````text
/** TODO: remove each released path, and its mapping, after the first release that serves the new one. */
````

### `services/console-server/src/test/java/dev/transitfeed/console/adapter/inbound/web/HistoryGapsControllerTest.java:80`: rewrite, rule 7

Test: copies the report times set in the BeforeEach below

Replace with:

````text
/** No report ever leaves the buffer, so the context is dropped after these cases. */
````

### `services/console-server/src/test/java/dev/transitfeed/console/adapter/inbound/web/HistoryMomentsControllerTest.java:55`: delete, rule 7

Test: copies the moment and report time written in the literal below

Delete:

````text
/** The one position the buffer holds at 10:03:00, taken at 10:00:00. */
````

### `services/console-server/src/test/java/dev/transitfeed/console/adapter/inbound/web/HistoryMomentsControllerTest.java:119`: rewrite, rule 7

Test: copies the stopped clock's time from the class properties

Replace with:

````text
/** The server's clock is stopped, and a browser's may run a little ahead of it. */
````

### `services/console-server/src/test/java/dev/transitfeed/console/adapter/inbound/web/HistoryMomentsControllerTest.java:140`: rewrite, rule 7

Test: copies the report times and the buffer's sizes

Replace with:

````text
/** The replay is read whole, so the buffer covers every moment whose whole trail it still keeps. */
````

### `services/console-server/src/test/java/dev/transitfeed/console/adapter/inbound/web/StoppedClockConfig.java:11`: rewrite, rule 8

Test: {@code test.clock.instant} is decorative; the @ one is needed

Replace with:

````text
/**
 * A clock that stands still, at test.clock.instant where a test sets it. {@code @TestConfiguration}
 * keeps it out of component scanning, so only a test that imports it gets it.
 */
````

### `services/console-server/src/test/java/dev/transitfeed/console/adapter/outbound/stream/VehicleStreamBroadcasterBacklogTest.java:91`: rewrite, rule 7

Test: copies the default retention and window

Replace with:

````text
/** The position is older than the window and still inside the retention. */
````

### `services/console-server/src/test/java/dev/transitfeed/console/adapter/outbound/stream/VehicleStreamBroadcasterBacklogTest.java:130`: rewrite, rule 7

Test: copies the default retention and window

Replace with:

````text
/** The Departure ends up older than the window and still inside the retention. */
````

### `services/console-server/src/test/java/dev/transitfeed/console/adapter/outbound/stream/VehicleStreamBroadcasterBacklogTest.java:372`: rewrite, rule 7

Test: repeats the 180s of the property on the next line

Replace with:

````text
// The halt sweep runs once per retention, and these cases' times are set against this one.
````

### `services/console-server/src/test/java/dev/transitfeed/console/adapter/outbound/stream/VehicleStreamBroadcasterTest.java:267`: rewrite, rule 7

Test: repeats the 180s of the property on the next line

Replace with:

````text
// The halt sweep runs once per retention, and these cases' times are set against this one.
````

### `services/console-server/src/test/java/dev/transitfeed/console/application/HaltedVehiclesBufferTest.java:160`: delete, rule 1

Test: restates the arrival and departure applied in the body below

Delete:

````text
/** The halt runs from SIX to SIX + 40 s. */
````

### `services/console-server/src/test/java/dev/transitfeed/console/application/HaltedVehiclesBufferTest.java:316`: rewrite, rule 7

Test: false for the cases that hear another Vehicle first, whose sweeps start earlier

Replace with:

````text
/** Sweeps fall once per retention, counted from the first Event time the buffer sees. */
````

### `services/console-server/src/test/java/dev/transitfeed/console/application/HaltedVehiclesBufferTest.java:320`: rewrite, rule 7

Test: copies the helper's time, and wrongly: 17:57:30 is two and a half minutes before 18:00, not three and a half

Replace with:

````text
/**
 * The other Vehicle's earlier position sets the sweeps to 18:00:30 and 18:03:30, so one falls inside
 * the halt after the Arrival has left the retention.
 */
````

### `services/console-server/src/test/java/dev/transitfeed/console/application/RecentPositionsBufferPropertyTest.java:24`: rewrite, rule 7

Test: copies the window constants' values

Replace with:

````text
/**
 * Properties of the backlog buffer over generated report lists.
 *
 * <p>The minimum point spacing is zero, so "after the newest kept point" alone decides what is kept.
 * With the long window every generated time lies within one window of every other, so nothing is
 * trimmed or swept for age. The bounds are checked with a short window and a generated retention of at
 * least that, both shorter than many lists span.
 */
````

### `services/console-server/src/test/java/dev/transitfeed/console/application/RecentPositionsBufferPropertyTest.java:123`: rewrite, rule 7

Test: copies the generator's Stage age bound

Replace with:

````text
/**
 * The Event times of the points the buffer still holds, per Vehicle: what the pictures at all the
 * reports' Event times show together. No Vehicle is left out of the picture at its own point's time,
 * since every generated Stage age is within the age limit.
 */
````

### `services/console-server/src/test/java/dev/transitfeed/console/application/RecentPositionsBufferTest.java:383`: rewrite, rule 8

Test: {@code} wraps a plain expression

Replace with:

````text
/** The moment of every case is 10:01:40, TEN.plusSeconds(100). */
````

### `services/console-server/src/test/java/dev/transitfeed/console/application/RecentPositionsBufferTest.java:464`: delete, rule 7

Test: copies the sizes of the fixture, one of them already in its name

Delete:

````text
/** The window is 180 s and the retention 270 s. */
````

### `services/console-server/src/test/java/dev/transitfeed/console/config/BacklogSettingsTest.java:16`: rewrite, rule 7

Test: counts the defaults compared

Replace with:

````text
/**
 * Holds the backlog's retention against its window, and its defaults equal to the values project.toml
 * owns, which console-server cannot read at run time.
 */
````

### `services/refinement-processor/Dockerfile:67`: rewrite, rule 0

Test: cites planning tokens (D-21, D-22, plan 06-01 Task 2) and copies the DuckDB version from the URLs

Replace with:

````text
# The history reader's DuckDB extensions, approved with these checksums by the user on 2026-12-21.
# The reader loads them from this folder and downloads none at run time. They move with the duckdb pin
# of pyproject.toml: DuckDB looks under its own version.
````

### `services/refinement-processor/src/refinement_processor/adapters/inbound/history_api.py:191`: rewrite, rule 7

Test: counts the routes

Replace with:

````text
"""Build the API, admitting at most `concurrency` moments and `GAPS_PLACES` gap requests at a time."""
````

### `services/refinement-processor/src/refinement_processor/adapters/inbound/kafka_stream.py:93`: delete, rule 1

Test: restates the single line of the body and the signature

Delete:

````text
"""Read one topic, decode it, hand the frame to the archive use case and return its query."""
````

### `services/refinement-processor/src/refinement_processor/adapters/inbound/kafka_stream.py:103`: rewrite, rule 1

Test: the first sentence restates the body; only why the returned query is the writer's one is news

Replace with:

````text
"""Return the query the use case's write port started: Spark starts a streaming query on its writer."""
````

### `services/refinement-processor/src/refinement_processor/adapters/inbound/tests/unit/test_history_api.py:26`: delete, rule 1

Test: restates the constants and the fixture below

Delete:

````text
# The history these cases read starts and ends at these two moments, with one gap between.
````

### `services/refinement-processor/src/refinement_processor/adapters/inbound/tests/unit/test_history_api.py:83`: delete, rule 7

Test: only says 'same as that one' about a sibling

Delete:

````text
# Ends by itself, as HeldMomentReader's does.
````

### `services/refinement-processor/src/refinement_processor/adapters/inbound/tests/unit/test_history_api.py:121`: delete, rule 1

Test: the name INSIDE already says it

Delete:

````text
# A moment inside the history of read_one_gap_history.
````

### `services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/history_rows.py:83`: rewrite, rule 7

Test: 'as fetch_position_rows has' only asserts similarity to a sibling

Replace with:

````text
"""The halts running at the moment and those ended in the trail, paired by halt_rows.sql.

Each call has a cursor of its own.
"""
````

### `services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/tests/unit/test_history_rows.py:19`: delete, rule 1

Test: Every other time in the file is visibly written as AT_MS plus or minus an offset.

Delete:

````text
# T; the other times are written against it.
````

### `services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/tests/unit/test_history_rows.py:21`: delete, rule 7

Test: Copies the values of READ written below it; changing one makes the comment wrong.

Delete:

````text
# A look-back of 60 minutes, a look-ahead of 60 s, a trail of 180 s and a cap of 5 s.
````

### `services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/tests/unit/test_history_rows.py:40`: rewrite, rule 2

Test: An event given an earlier ingest time sorts before one added earlier; only the offset follows the order of adding.

Replace with:

````text
"""Adds stop events to the table, each at the next offset unless one is given."""
````

### `services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/tests/unit/test_history_rows.py:127`: delete, rule 1

Test: The expected value on the same line is a running halt with a departure after the moment.

Delete:

````text
# Still standing at the moment.
````

### `services/refinement-processor/src/refinement_processor/adapters/outbound/kafka/stream.py:41`: delete, rule 1

Test: Restates the function name, the topic option and the processingTime trigger below it.

Delete:

````text
"""Append the kept reports to the Clean topic, a batch every trigger interval."""
````

### `services/refinement-processor/src/refinement_processor/adapters/outbound/query_progress/drop_metrics.py:1`: rewrite, rule 1

Test: The account of observe and progress events repeats the use case's docstring; matching by field name and replay double-counting are what this module adds.

Replace with:

````text
"""The drop counters, added up from what each micro-batch observed.

Observation names are not read: any observed field named like a DropReasonEnum value is counted.
A replayed batch is counted again.
"""
````

### `services/refinement-processor/src/refinement_processor/adapters/outbound/query_progress/progress_log.py:1`: rewrite, rule 7

Test: The window rules hold; the list of what the line contains is an inventory of the fields below.

Replace with:

````text
"""Each streaming query's progress, logged once a minute as where its batches' time went.

A window holds the batches triggered in one clock minute and is written when the query's first
batch of a later minute arrives, so an idle query's last window waits for its next batch and the
window open at a stop is not written. A slow-down with uptime is read from which of the line's
quantities grows.
"""
````

### `services/refinement-processor/src/refinement_processor/adapters/outbound/query_progress/query_health.py:1`: rewrite, rule 1

Test: The last two sentences narrate onQueryProgress line by line.

Replace with:

````text
"""The process's health, fed by what the live query reports about itself.

Spark tells a listener of every query. The health is the live query's alone: an archive query
that reports progress is no sign the live one does, and one that ends does not stop the process.
"""
````

### `services/refinement-processor/src/refinement_processor/adapters/outbound/query_progress/tests/unit/test_offsets_behind.py:21`: delete, rule 1

Test: The conditional dict in the body shows that None leaves out the metrics.

Delete:

````text
"""A batch of one source, which reports no figure when `behind` is None."""
````

### `services/refinement-processor/src/refinement_processor/application/archive_raw_records_service.py:18`: rewrite, rule 1

Test: The first sentence restates the one-line body; the left-out field is the part a caller needs.

Replace with:

````text
"""A field of the value schema that the table has no column for is left out."""
````

### `services/refinement-processor/src/refinement_processor/application/clean_live_positions_service.py:1`: rewrite, rule 1

Test: Explains Spark's operator and repeats decide's role; only state survival and the counting contract are needed.

Replace with:

````text
"""The use case: raw reports in, the reports worth keeping to the write port.

What was last kept of a Vehicle sits in a value state that the checkpoint holds, so it outlives a
restart. Every report left out is counted per reason in the micro-batch's progress event, in
observed fields named by the `DropReasonEnum` values, which the drop counters read.
"""
````

### `services/refinement-processor/src/refinement_processor/application/clean_live_positions_service.py:169`: rewrite, rule 7

Test: The column names copy the select below and the write port's own comment.

Replace with:

````text
"""Hand `write` the kept reports and return its query.

A record that could not be read never reaches the rules.
"""
````

### `services/refinement-processor/src/refinement_processor/application/ports/inbound.py:23`: delete, rule 1

Test: The port name and the HistoryGaps return type already say start, end and gaps.

Delete:

````text
# Where the history starts and ends now, and its gaps.
````

### `services/refinement-processor/src/refinement_processor/application/read_history_gaps_service.py:39`: delete, rule 1

Test: The method name, its parameter and the body say exactly this.

Delete:

````text
"""Take in a scan's buckets and drop every bucket that starts before `drop_before_ms`."""
````

### `services/refinement-processor/src/refinement_processor/domain/past_moment.py:82`: delete, rule 1

Test: Restates the class name HaltRead.

Delete:

````text
"""What one read of the halts at a moment takes."""
````

### `services/refinement-processor/src/refinement_processor/domain/past_moment.py:135`: delete, rule 1

Test: The condition below says this; the reason is given where reference_ms is set.

Delete:

````text
# The newest Ingest time of a counted report that was ingested at or before the moment.
````

### `services/refinement-processor/src/refinement_processor/domain/recording_gaps.py:39`: delete, rule 1

Test: Restates the class name IngestScan.

Delete:

````text
"""What one scan of the appended rows found."""
````

### `services/refinement-processor/src/refinement_processor/domain/tests/unit/test_cleaning_pass.py:32`: rewrite, rule 4

Test: The reason and the label are fused into two fragments ending in a colon.

Replace with:

````text
# Steps between two Ingest times, coarse so that both sides of each limit are drawn.
````

### `services/refinement-processor/src/refinement_processor/domain/tests/unit/test_cleaning_pass.py:37`: rewrite, rule 7

Test: Copies distances from the tuple; the straddling rule holds without them.

Replace with:

````text
# Offsets north and east of one point. The distances straddle the speed limit over the steps above,
# and the longest is a jump over any gap a speed is checked over, so both sides of it are drawn.
````

### `services/refinement-processor/src/refinement_processor/domain/tests/unit/test_past_moment.py:43`: delete, rule 1

Test: The function name, return type and one-line comprehension say this.

Delete:

````text
"""Each listed Vehicle's Ingest time, by its number."""
````

### `services/refinement-processor/src/refinement_processor/domain/tests/unit/test_past_moment.py:180`: rewrite, rule 7

Test: Wrong as written: no "01216" appears in this case; the other operator's halt is for "A".

Replace with:

````text
# "B" is over the age limit; "A" of another operator is another vehicle.
````

### `services/refinement-processor/src/refinement_processor/domain/tests/unit/test_recording_gaps.py:1`: rewrite, rule 7

Test: Copies GAP_MS and KEPT_DAYS, which are declared below.

Replace with:

````text
"""The gap rule over literal buckets of Ingest time."""
````

### `services/refinement-processor/src/refinement_processor/history_reader.py:47`: delete, rule 1

Test: Repeats the name and the docstring of refresh_ingest_buckets, the single call below.

Delete:

````text
"""Merge the rows appended to `lake` since the last scan into `state`."""
````

### `services/refinement-processor/src/refinement_processor/history_reader.py:142`: rewrite, rule 1

Test: The log-level clause narrates the call; one database and SIGTERM handling are the non-visible facts.

Replace with:

````text
# One process, so one database. uvicorn handles SIGTERM.
````

### `services/refinement-processor/src/refinement_processor/settings.py:1`: rewrite, rule 7

Test: Out of date: the history reader also reads Settings, and project.toml now gives more than thresholds and kept days.

Replace with:

````text
"""All configuration (Constitution Section 1).

Each entry point reads `Settings` once from environment variables, whose names are the upper-case
field names with no service prefix. The module-level values are fixed in code, and the domain's
limits are read from project.toml.
"""
````

### `services/refinement-processor/src/refinement_processor/settings.py:118`: delete, rule 1

Test: The field name history_api_port says this.

Delete:

````text
# Where the history reader answers past moments.
````

### `services/refinement-processor/src/refinement_processor/settings.py:120`: rewrite, rule 1

Test: The first sentence restates the two field names; the refusal and the tie to console-server's value remain.

Replace with:

````text
# A request past the limit is refused (docs/adr/tech/0023-history-read-path.md, "Capacity"). The
# wait is console-server's own for an unreachable reader.
````

### `services/refinement-processor/src/refinement_processor/settings.py:125`: rewrite, rule 1

Test: The first sentence restates the field name; the retention coupling is the point.

Replace with:

````text
# The ADR counts this period into console-server's retention: a longer one opens a band no source
# answers.
````

### `services/refinement-processor/src/refinement_processor/settings.py:154`: rewrite, rule 7

Test: Lists the keys the validation models below already declare.

Replace with:

````text
"""Read the window of a past moment from project.toml; a missing or mistyped key raises."""
````

### `services/refinement-processor/src/refinement_processor/settings.py:170`: rewrite, rule 7

Test: Lists the tables and key the body and models already hold.

Replace with:

````text
"""Read the cleaning thresholds from project.toml; a missing or mistyped key raises."""
````

### `services/refinement-processor/src/refinement_processor/settings.py:242`: delete, rule 1

Test: The same reason stands at INGEST_BUCKET_MS, which the gt constraint names.

Delete:

````text
# A gap is looked for between two buckets only, so none shorter than a bucket is seen.
````

### `services/refinement-processor/src/refinement_processor/spark_session.py:1`: rewrite, rule 7

Test: Lists the entry points that call it.

Replace with:

````text
"""The Spark session: local mode in one JVM, as SPIKE-06 sized it.

Wiring of the entry layer.
"""
````

### `services/refinement-processor/src/refinement_processor/tests/integration/conftest.py:75`: rewrite, rule 7

Test: Copies the refresh interval held in Settings.

Replace with:

````text
# How long a past moment or a gap may stay unanswered once its rows are archived: the history
# reader learns of new rows only at its next refresh.
````

### `services/refinement-processor/src/refinement_processor/tests/integration/conftest.py:187`: delete, rule 1

Test: The fixture name history_reader_address says this.

Delete:

````text
"""The address of the history reader's API."""
````

### `services/refinement-processor/src/refinement_processor/tests/integration/conftest.py:386`: rewrite, rule 7

Test: Copies the 10 minutes written in the body.

Replace with:

````text
"""A whole UTC second shortly in the past, inside the days the history keeps."""
````

### `services/refinement-processor/src/refinement_processor/tests/integration/conftest.py:869`: rewrite, rule 7

Test: Copies the value of UNAVAILABLE_SECONDS.

Replace with:

````text
"""What `ask` is answered; asked again while the answer is 503, for at most UNAVAILABLE_SECONDS."""
````

### `services/refinement-processor/src/refinement_processor/tests/integration/test_cleaning_integration.py:1`: rewrite, rule 7

Test: Points at where helpers live and names the one exceptional case; the isolation rule holds without either.

Replace with:

````text
"""The built image between a real Kafka and a real Schema Registry.

Reports go in on the raw topic, framed as the ingest frames them, and what the processor kept is
read from the Clean topic with the Confluent deserializer. Nothing here imports pyspark. Each case
has a Vehicle of its own and ends with a newer report of that Vehicle: it is on the Clean topic
after everything the processor decided before it. A case that publishes no frame after that report
reads `/metrics` instead.
"""
````

### `services/refinement-processor/src/refinement_processor/tests/integration/test_history_boundary_integration.py:1`: rewrite, rule 1

Test: The fixtures sentence restates pytest's conftest convention.

Replace with:

````text
"""The built console-server image answering from the built image's history reader, over the tables
the same image's processor wrote. Console-server's consumer is off, so every answer comes from the
reader.
"""
````

### `services/refinement-processor/src/refinement_processor/tests/integration/test_history_boundary_integration.py:53`: rewrite, rule 7

Test: Copies the offset and the count from the list below.

Replace with:

````text
"""A Vehicle's reports from the base on and an earlier one of another Vehicle, archived and known
to the history reader."""
````

### `services/refinement-processor/src/refinement_processor/tests/integration/test_history_reader_integration.py:1`: rewrite, rule 7

Test: Copies the 10 and 20 minute offsets held in base_time and the gap case.

Replace with:

````text
"""The built image's history reader answering past moments and gaps from the tables the same
image's processor wrote, with the reader's own read-only keys.

A case's times are offsets from a base in the recent past, inside the days the history keeps. The
gap case's base lies further back, so that no other case's report falls between its own two bursts,
whichever case runs first.
"""
````

### `services/refinement-processor/src/refinement_processor/tests/integration/test_history_reader_integration.py:41`: delete, rule 1

Test: The alias name says it, and the fixture's docstring says it again.

Delete:

````text
# One request for the history's bounds and gaps.
````

### `services/refinement-processor/src/refinement_processor/tests/integration/test_history_reader_integration.py:46`: rewrite, rule 7

Test: Copies the retry limit and omits that `at` is cut to a whole second.

Replace with:

````text
"""The reader's moment for `at` cut to a whole second; asked again while it answers 503."""
````

### `services/refinement-processor/src/refinement_processor/tests/integration/test_history_reader_integration.py:60`: rewrite, rule 7

Test: Copies the value of UNAVAILABLE_SECONDS.

Replace with:

````text
"""The gaps that start at or after `first` and end at or before `last`; asked again while
there is none, for at most UNAVAILABLE_SECONDS."""
````

### `services/refinement-processor/src/refinement_processor/tests/integration/test_history_reader_integration.py:107`: delete, rule 1

Test: `first` is visibly sent twice on adjacent lines.

Delete:

````text
# The same record again.
````

## Decision records (no change proposed)

Verdicts other than `keep` that keep the comment: long, or protecting a settled choice.

| file:line | rule | deciding test |
| --- | --- | --- |
| `deploy/base/prometheus/prometheus.yml:50` | decision-record | observed-behavior: kernel 6.12 counting of kills, and the server-wide scope of the readings |
| `deploy/base/prometheus/prometheus.yml:62` | decision-record | observed-behavior: cAdvisor's OOM counter stays 0 under k3d, dated 2026-12-24; kubelet answers 401 without a token |
| `deploy/base/refinement-processor/cronjob.yaml:24` | decision-record | observed-behavior: measured durations behind the deadline, and what was not timed, with their spike reference |
| `deploy/base/refinement-processor/cronjob.yaml:65` | decision-record | observed-behavior: measured memory.peak with no OOM kill, referenced |
| `deploy/base/refinement-processor/cronjob.yaml:76` | decision-record | observed-behavior: measured spill peak behind the size limit, and what eviction does |
| `deploy/base/refinement-processor/deployment-history-reader.yaml:32` | decision-record | not-checked: the reader's memory saving from this setting has not been measured |
| `deploy/base/seaweedfs/deployment.yaml:59` | decision-record | one-way-door: making the key required would take the whole store down on an older release |
| `deploy/base/seaweedfs/deployment.yaml:99` | decision-record | one-way-door: mounting into /etc/seaweedfs would hide filer.toml |
| `deploy/base/seaweedfs/kustomization.yaml:9` | decision-record | observed-behavior: the bucket owner may do everything whatever its actions say, so no identity gets an account |
| `services/console-server/src/main/java/dev/transitfeed/console/adapter/outbound/history/HistoryGapsReader.java:16` | decision-record | observed-behavior: Jackson passes surplus and absent fields unless told otherwise |
| `services/console-server/src/main/java/dev/transitfeed/console/adapter/outbound/history/HistoryMomentReader.java:19` | decision-record | observed-behavior: Jackson's default for absent objects versus absent numbers |
| `services/console-server/src/main/java/dev/transitfeed/console/config/HistoryConfig.java:46` | decision-record | observed-behavior: the reader's server does not speak HTTP/2 |
| `services/console-server/src/test/java/dev/transitfeed/console/adapter/inbound/kafka/records/EventLogContainersRecord.java:25` | decision-record | observed-behavior: Testcontainers keeps the tag-less repository when a digest follows |
| `services/console-server/src/test/java/dev/transitfeed/console/adapter/inbound/kafka/records/EventLogContainersRecord.java:40` | decision-record | observed-behavior: the _schemas topic cannot be created on one broker at factor 3 |
| `services/console-server/src/test/java/dev/transitfeed/console/application/HaltedVehiclesBufferTest.java:146` | decision-record | observed-behavior: withSeed is deprecated on purpose, and the seed comes from the build |
| `services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/inbound/mqtt_feed.py:66` | decision-record | observed-behavior: paho decodes the topic on attribute read, so the try wraps a plain access |
| `services/refinement-processor/src/refinement_processor/adapters/inbound/tests/unit/test_history_api.py:21` | decision-record | observed-behavior: the test client's event loop needs a socket pair that --disable-socket refuses |
| `services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/history_rows.py:28` | decision-record | observed-behavior: slicing keeps arrays and objects from being held together, referenced to the spike |
| `services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/history_rows.py:123` | decision-record | observed-behavior: calls on one DuckDB connection wait for each other, and why the re-read is safe |
| `services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/history_rows.py:146` | decision-record | observed-behavior: a second query on a shared connection drops the first result |
| `services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/history_rows.py:158` | decision-record | observed-behavior: a column with a null comes as a masked array |
| `services/refinement-processor/src/refinement_processor/domain/cleaning_pass.py:1` | decision-record | one-way-door: stops a reader from folding the duplicate loop back into decide; gives the reason, the ADR and the test that holds them equal. |
| `services/refinement-processor/src/refinement_processor/domain/past_moment.py:11` | decision-record | not-checked: the spike's text does not mention tuples; the note records the positional contract and stops a change to a dataclass. |
| `services/refinement-processor/src/refinement_processor/tests/integration/test_history_boundary_integration.py:26` | decision-record | observed-behavior: dated timing that justifies the raised limit, with the lint suppression it explains. |
| `services/refinement-processor/src/refinement_processor/tests/integration/test_history_reader_integration.py:31` | decision-record | observed-behavior: dated timing that justifies the raised limit, with the lint suppression it explains. |
