---
phase: 06-history-in-the-ui
reviewed: 2026-12-25T20:52:00Z
depth: standard
commits: [c8c9e33d, ae5712bb, bdf23e69, add4e1a8, 5bc8aae9]
files_reviewed: 23
files_reviewed_list:
  - deploy/base/refinement-processor/deployment-history-reader.yaml
  - deploy/overlays/nonprod/4-front/ingressroute.yaml
  - deploy/overlays/prod/5-front/ingressroute.yaml
  - deploy/stacks/front/middleware.yaml
  - services/console-server/Dockerfile
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/inbound/web/DeadlineResponseWrapper.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/inbound/web/HistoryGapsController.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/inbound/web/HistoryMomentsController.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/inbound/web/HistoryMomentsLimitFilter.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/outbound/history/HistoryGapsReader.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/outbound/history/HistoryMomentReader.java
  - services/console-server/src/main/java/dev/transitfeed/console/application/exceptions/HistoryRefusedException.java
  - services/console-server/src/main/java/dev/transitfeed/console/config/HistoryConfig.java
  - services/console-server/src/main/java/dev/transitfeed/console/config/records/HistorySettingsRecord.java
  - services/console-server/src/test/java/dev/transitfeed/console/adapter/inbound/web/HistoryGapsControllerTest.java
  - services/console-server/src/test/java/dev/transitfeed/console/adapter/inbound/web/HistoryMomentsControllerTest.java
  - services/console-server/src/test/java/dev/transitfeed/console/adapter/inbound/web/HistoryMomentsLimitFilterTest.java
  - services/console-server/src/test/java/dev/transitfeed/console/adapter/inbound/web/ThrowingRequestConfig.java
  - services/console-server/src/test/java/dev/transitfeed/console/adapter/outbound/stream/VehicleStreamBroadcasterTest.java
  - services/console-server/src/test/java/dev/transitfeed/console/testsupport/SlowClient.java
  - services/refinement-processor/src/refinement_processor/history_reader.py
  - services/refinement-processor/src/refinement_processor/tests/unit/test_history_reader.py
  - docs/adr/tech/0016-abuse-protection-bucket4j.md
findings:
  critical: 1
  warning: 6
  info: 0
  total: 7
status: issues_found
---

# Phase 6: review of the fix commits

## Summary

One BLOCKER: the `Recreate` change in `bdf23e69` cannot be applied over the `history-reader` that nonprod already runs. I found no defect in the runtime behaviour of the filter, the deadline wrapper, the WARN fix or the attach retry. The six WARNINGs are one test gap and five project-rule points.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01 (BLOCKER): `strategy: Recreate` is refused over the live nonprod Deployment

**File:** `deploy/base/refinement-processor/deployment-history-reader.yaml:14-15` (`bdf23e69`)

**Failing input:** `mise run nonprod:deploy` on a cluster that holds the earlier `history-reader`. Skaffold applies with `--server-side --force-conflicts` (`skaffold.yaml`). The live object has the API server's default `strategy.rollingUpdate`, which no applier owns, so the apply keeps it next to `type: Recreate`.

**Measured** on a throwaway k3s `v1.35.5` API server (nonprod's image), applying the file before the commit and then the file after it with the same flags:

```text
The Deployment "history-reader" is invalid: spec.strategy.rollingUpdate: Forbidden:
may not be specified when strategy `type` is 'Recreate'
```

**Who is hit:** nonprod. `build/0614-gate-browser.log:292` shows the Deployment applied server-side there, and 06-14-SUMMARY records its pod. I did not query the cluster, so a later manual delete would not be visible to me. Prod is not hit: the file is not on `origin/main`, so prod creates the object new.

**Fix** (measured: applies over the old object), with the same intent of no second reader beside the old one:

```yaml
  strategy:
    rollingUpdate:
      maxSurge: 0
      maxUnavailable: 1
```

The new pod can be created while the old one is still terminating, and waits `Pending` for that moment. The alternative is to keep `Recreate` and delete the nonprod Deployment once before the next deploy. `rollingUpdate: null` does **not** work (measured, same error).

The commit ships no test and does not say why none can hold it (EP-02). Only applying over a live object shows this.

## Warnings

### WR-01: The tests pass with the write deadline ten times too short

**File:** `services/console-server/src/test/java/dev/transitfeed/console/adapter/inbound/web/HistoryMomentsLimitFilterTest.java:118-138`

**Failing input:** replace `history.momentWriteDeadline()` with `history.momentWriteDeadline().dividedBy(10)` in the filter. All 32 cases of `*HistoryMoments*` still pass (measured). In production that is 3 s in place of 30 s, and slow but legitimate clients are cut. No case asserts that a large answer read within the deadline ends whole. By reading, nothing pins "counted from the first byte" either.

**Fix** (checked: fails on that mutant, passes on the real code):

```java
@Test
void historyMoments_withAnAnswerReadWithinTheDeadline_endWithTheLastChunk() throws Exception {
    holdUnread(1);
    Thread.sleep(Duration.ofSeconds(1));

    byte[] rest = clients.getFirst().fetchStream(Duration.ofSeconds(30)).readAllBytes();

    assertThat(new String(rest, StandardCharsets.US_ASCII)).endsWith("\r\n0\r\n\r\n");
}
```

### WR-02: The route path constant lives in the controller and is imported by the config (EP-10)

**File:** `.../adapter/inbound/web/HistoryMomentsController.java:31`, `.../config/HistoryConfig.java:54`

**Failing state:** `PATH` is now shared by two modules and sits beside one of its users, which is EP-10's Bad case.

**Fix:** define it once in a concept-named constants class that both import.

### WR-03: `HistoryMomentsLimitFilterTest` has two behaviour groups and no `@Nested` (X-06)

**File:** `.../HistoryMomentsLimitFilterTest.java:79-138`

**Failing state:** three cases concern which requests are counted against the places (four at a time, other spellings, after a throw) and two concern the write deadline.

**Fix:** two `@Nested` groups, one for the places and one for the deadline.

### WR-04: New names outside the Router's verbs and role words

**File:** `DeadlineResponseWrapper.java:17,78`; `HistoryConfig.java:51`; `HistoryMomentsLimitFilterTest.java:54,69,140`; `test_history_reader.py:57`

- Verbs: `requireTimeLeft` (the Router's word for "raise if wrong" is `validate`), `fillTheBuffer`, `readEveryAnswer`, `holdUnread`, `ask`, and the bean method `historyMomentsLimitFilter`.
- Role words: `DeadlineResponseWrapper` and `RefusingOnce` end in none.

**Fix:** rename (`validateTimeLeft` and so on), or have the user record the departures in the Router.

### WR-05: Comments that copy values the code holds (review-comments rules 4 and 7)

| File | Verdict | Deciding test |
| --- | --- | --- |
| `deploy/stacks/front/middleware.yaml:30-31` | rewrite | "answers 4 at a time" and "four addresses" go wrong when the default changes, although the rule holds |
| `.../config/records/HistorySettingsRecord.java:10-17` | rewrite | copies "four" and "30 s", and runs eight lines with no blank line after the summary |
| `.../HistoryMomentsLimitFilterTest.java:29-33` | rewrite | "4,000 Vehicles" copies the loop bound; "larger than the socket buffers take" is the point |

`deploy/overlays/prod/5-front/ingressroute.yaml:1-4` also lists the reasons held in the nonprod file. The uncommitted tree already rewrites it, so nothing more is asked.

### WR-06: A servlet filter that limits requests, against the Constitution's seam line

**File:** `docs/engineering-practices/CONSTITUTION.md`, Section 1 "Seams"; `.../config/HistoryConfig.java:51`

**Failing state:** the line says request-rate and stream limits are Traefik middlewares, "never a servlet filter in `console-server`". The new filter is a bound on concurrent requests, not a rate or stream limit, and Traefik cannot give the same heap bound tied to the write. A reader of that line alone could still remove it or refuse the next one.

**Fix:** run `rushmore update` and name the exception (a heap bound may be a filter). The project's `CLAUDE.md` asks for that run anyway, since deploy config changed.

## Filter and wrapper: what was checked

| Question | Result | How |
| --- | --- | --- |
| Place leaked or released twice | No. One `tryAcquire`, one `release` in `finally`, and the `CloseNowException` is thrown inside the `try` | read; the release mutant fails the tests |
| Async or error dispatch | No path found. The handler is synchronous, and `/error` does not match the URL pattern | read |
| `//`, `/./`, `/x/../`, `;x=1`, `%3a`, `%61`, `HEAD` with four places held | All answered 503, so all counted | measured |
| Trailing slash, `%3B`, `.json`, upper case, `%2F` | 404 or 400, the handler is not reached | measured |
| `RouterFunction` | `console-server` has none | grep |
| Traefik rule choice | Traefik 3.8.2 sends the seven spellings tried to the lookup rule, so none drops to the rule without the in-flight cap | measured, routing only |
| Response after an aborted write | Cut after about 1 MB of about 8 MB, mid-JSON, no last chunk, no error body appended, no WARN or ERROR logged | measured |
| Why the flag is seen | Spring reports the refused write as a client that went away, so the chain returns normally and the filter closes the connection | read in Spring 7.1.0 sources |
| Gate route check and IngressRoute schema | The regex in `gate.fish` accepts the exact `Path` rule; the vendored CRD accepts `respondingTimeouts` | read; measured |

Also read with no finding: the reader's two 503 causes (busy, not yet recorded) are the only ones `history_api.py` raises, so real outages still log at WARN. A stale reader's refusals are now debug in `console-server`, but the reader logs them itself. No `duckdb` exception subclasses `ValueError`, so the attach retry does not swallow or end on the wrong one.

## Can the new tests fail?

Yes. Each row ran on a temporary export of `5bc8aae9`.

| Code under test | Result |
| --- | --- |
| Unmutated | 7 of 7 filter cases pass |
| Filter as before `ae5712bb` (no deadline) | both deadline cases fail |
| No `CloseNowException` | `endWithoutTheLastChunk` fails |
| `release` outside `finally` | 7 of 7 fail |
| Filter not registered | 4 fail |
| Readers and controllers as before `add4e1a8` | both refusal cases fail |
| `history_reader.py` as before `5bc8aae9` | the attach retry case fails |
| Deadline divided by 1000 | 4 fail |
| Deadline divided by 10 | **all pass** (WR-01) |

The two "logs a warning" cases and the "lacks a setting" case pass on the unfixed code by design: they guard the opposite mistake. I did not run a mutant for them.

## Rules passes and their limits

- **rushmore review:** placement, layer direction and cohesion are clean. EP-10, X-06, the Router names and the seam line are above. EP-01 is not reported for `RefusingOnce`: the file already used hand-written stand-ins of this shape, though no override line names it. Mechanical checks: not seen.
- **review-comments:** the scan listed 31 units, 29 of them from these commits, graded by reading. Verdicts were not recorded in its ledger.
- **review-tests:** applied only in part. I applied the rigor rules by reading, with the hand mutants above. No mutation tool ran (rule 4 is PARTIAL), and the parsimony ledger and cost passes were not run.

## Not checked

- The live cluster. Traefik's `writeTimeout`, `inFlightReq` and 429 at run time (the commit's 60 s measurement was not repeated).
- The heap figures (9.6 MiB per answer, the eighth of 307 MiB), and reader-backed answers' heap.
- Whether a slow request body can hold a place. By inference a multipart body is read inside the chain, with Traefik's 60 s bounding it.
- The full test suite, gate and lint.
- The uncommitted changes another agent holds in the tree, and the docs in these commits other than the `ADR-tech-0016` limits section.
- The console client's handling of 429 or 503: it has no lookup call yet.
