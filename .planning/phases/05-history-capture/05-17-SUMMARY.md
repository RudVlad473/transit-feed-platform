---
phase: 05-history-capture
plan: 17
subsystem: verification
tags: [closing-run, gate, trivy, nonprod, playwright]
requires:
  - phase: 05-history-capture
    provides: "plans 05-01 to 05-16 and 05-18, all committed"
provides:
  - "The phase's closing run over its final tree: seven of eight commands exit 0, one fails on advisories the phase did not cause"
  - "The edge accounting of the phase (13 = 10 + 3)"
affects: [phase-verification]

# estimateTokens scale (chars/4) over the one file this plan wrote (this SUMMARY); no code changed.
actuals:
  tokens: 2400
  tasks: 1
  commits: 0
commits: 0
plan_head_before: 855a1236384e9fa7a6a7c88971e6c1a0f7e5eb16
plan_head_after: 855a1236384e9fa7a6a7c88971e6c1a0f7e5eb16

key-files:
  created:
    - .planning/phases/05-history-capture/05-17-SUMMARY.md
  modified: []

key-decisions:
  - "gate:remote-images failed on four images that were pinned before the phase and not touched by it; not fixed here, put to the user"

requirements-completed: []

duration: about 62 minutes of command time (3,434 s summed from the table below), not timed end to end
completed: 2026-12-15
status: blocked-on-user-decision
---

# Phase 5 Plan 17: The closing run

**The phase's final tree passes gate:full, gate:images, the deploy and all four browser projects; gate:remote-images fails on 4 of 8 third-party images with HIGH advisories that predate the phase, and those items, plus the CLAUDE.md sentence of plan 05-16, wait for the user.**

## Base commit and tree

- **Base commit:** `01f7656d5c6dbc7eb8e73e9e7b70a2aae789e92c` (`docs(05): record Traefik in the cluster and the Duck DNS name as D-15`), the parent of `4e2d57a`, the first commit of plan 05-02 (`git log --reverse --grep='(05-0[1-3])'`).
- **HEAD at the run:** `855a1236384e9fa7a6a7c88971e6c1a0f7e5eb16`.
- **Precondition:** `git status --porcelain -- services deploy scripts tests docs project.toml mise.toml` printed nothing, and `live-feed` read off (see "Flag").
- `.planning/state.json` was modified before this plan and is unrelated; not touched, not committed.

## Commands run

Each ran once, one at a time, on this machine. Logs are in `build/closing/` (gitignored).

| # | Command | Exit | Duration | Result |
|---|---------|------|----------|--------|
| 1 | `mise run gate:full` | 0 | 2546 s | "gate: full passed"; `trivy-fs` and `trivy-licences` (307 licences) PASS |
| 2 | `mise run gate:images` | 0 | 79 s | "gate: images passed"; `trivy-images` PASS |
| 3 | `mise run gate:remote-images` | **1** | 51 s | "scanned 8 remote images", FAIL on 4 (below) |
| 4 | `mise run nonprod:deploy` | 0 | 131 s ("deployed in 131 s") | 13 stages, every pod Running, 0 new restarts |
| 5 | `mise run browser:page-load` | 0 | 68 s | 11 passed |
| 6 | `mise run browser:scenario-map` | 0 | 369 s | 13 passed |
| 7 | `mise run browser:property` | 0 | 112 s | 2 passed (fast-check seeds 2064248777 and 2064297539) |
| 8 | `mise run browser:building-tiles` | 0 | 78 s | 2 passed |

- **Not run, by the plan:** `gate:scan` (its lockfile and tree scans are in command 1, its image scan is command 2, its remote scan is command 3) and `gate:browser` (its spec files are inside commands 5 to 8, its deploy is command 4).
- **Directions:** every check ran on the final tree only, in the pass direction. No check was run against an unfixed tree, because no code was changed and no fix was made, so no "fails without it" direction exists to report.
- **Exit capture:** exits of commands 1 to 8 were read from `$?` straight after each command. The two `mise run nonprod:run -- true` flag reads (before and after) printed their output but their exit status was not captured (my shell pipeline hid it); each ended with "healthy after N s" or `live-feed is off`, which only prints on the success path.
- **Browser judging:** the four projects are pass/fail specs run through `cluster.fish run`, not a judgement of what the page looks like or how it performs, so no visible window was opened. A window inside WSL would not be the user's own browser either.

## Flag

`live-feed` read **off** before the gate (`mise run nonprod:run -- true`: "live-feed is off") and **off** after the last browser project (same command, "live-feed is off"). It was never on, so nothing was turned off. `cluster.fish run` also printed "live-feed is off" inside each of the four browser projects.

## Deploy: what was applied and what the pods logged

The deploy was the first to apply quick task 261215-opm (renamed ports, volumes, Traefik middleware, manifest files). It rolled `hfp-feed-ingest`, `refinement-processor`, `traefik` and `fluent-bit` in place; `console-server` (178 min old), Flipt, Kafka, the registry, Prometheus and SeaweedFS were not replaced.

Startup logs of the four new pods, read whole (`kubectl logs --tail=-1`, ERROR search: `error|level…error|ERR|exception|traceback`, case-insensitive):

| Pod | Lines | ERROR hits |
|-----|-------|------------|
| `traefik-b477dbd7c-bwd87` (hsl-front) | 0 | none; the log is empty. Ready, 0 restarts. The deployment sets `--accesslog=true`, `--accesslog.format=json` and no log level; I believe Traefik's default level is ERROR, so an empty log means no error line, but I did not confirm that default in this tree. An empty log is also what a pod that never wrote anything would show, so this is weaker evidence than the other three. |
| `fluent-bit-lk8t9` | 47 | none |
| `hfp-feed-ingest-858b4b7676-5v645` | 2 | none: `broker_selected` (host `mosquitto`, `test_environment` true) and `mqtt_connected` (Success), which agrees with the flag off |
| `refinement-processor-5bf8f85974-x765h` | 32 | 4 matches, all the same Spark `WARN AvroSerializer: Writing Avro files with non-nullable Avro schema and nullable catalyst schema will throw runtime exception if there is a record with null value`. The word "exception" is in a WARN line's text; no ERROR-level line. |

Healthy therefore means: the deploy's own stages passed, all pods are Ready, the ingest reads the broker the flag says, and the four logs hold no ERROR-level line. The Avro WARN is new to my read and I did not check whether earlier pods logged it.

## Failure with disposition: `gate:remote-images` (exit 1)

Four of the eight remote images carry HIGH advisories with a fix available (0 CRITICAL). The other four (SeaweedFS 4.57, Flipt v2.14.2, Traefik v3.8.2 and Prometheus v3.17.0-rc.0) printed no findings.

| Image | Findings | Advisories |
|-------|----------|------------|
| `confluentinc/cp-schema-registry:8.4.1@sha256:fbc6b579…` (redhat 9.9) | 8 HIGH | CVE-2026-136270 (glibc, glibc-common, glibc-minimal-langpack), CVE-2026-124851 (libzstd), CVE-2026-107494 and CVE-2026-124709 (openssl-libs), CVE-2026-82049 (python3, python3-libs) |
| `docker.io/fluent/fluent-bit:5.2.1@sha256:8db4e4fc…` (debian 13.8) | 1 HIGH | CVE-2026-136270 (libc6 2.41-12+deb13u5, fixed in deb13u6) |
| `quay.io/strimzi/kafka:1.3.1-kafka-4.3.2@sha256:bc23e15a…` (redhat 9.9) | 10 HIGH in the OS layer, plus 1 HIGH in `opt/kafka-exporter/kafka_exporter` (gobinary) | the same OS set as the registry image, plus CVE-2026-116591 (`klauspost/compress` v1.20.0, fixed in 1.20.2) in the exporter binary |
| `quay.io/strimzi/operator:1.3.1@sha256:55460ee2…` (redhat 9.9) | 10 HIGH | the same OS set |

The six distinct IDs in the log: CVE-2026-136270, -124851, -107494, -124709, -82049, -116591. Five of them are OS-package advisories shared by the three redhat images (and CVE-2026-136270 also by fluent-bit's debian glibc); only CVE-2026-116591 is a library inside one binary.

**Not caused by the phase.** Evidence:
- The four images were pinned in earlier phases: cp-schema-registry and Strimzi kafka/operator in 01-08 (2026-11-25), fluent-bit 5.2.1 in 01.1-09 (2026-12-01). `git log -S` over `deploy`, `scripts`, `mise.toml` and `project.toml` finds no phase-5 commit that changed any of the four pins.
- At the base commit and at HEAD the fluent-bit pin is the same digest (`8db4e4fc1009fd6dabac7e6a3366ad006ca0c3a140ea938db79044d52964943d`); I read the base and HEAD lines for fluent-bit only, and the other three pins by their introducing commits, not by a base-versus-HEAD diff.
- Each advisory is dated 2026 and names a fixed package version, which a digest pinned on 2026-11-25 or 2026-12-01 cannot contain if the advisory came later; I did not check the advisories' publication dates. GATE.md states why this check is on the timer and not in a push: "an advisory appears against an image nobody touched".
- Phase 5's own images (command 2) and the lockfile and tree scans (command 1) are clean.

I did not fix, bump or accept anything. Not checked: whether newer upstream tags or digests of the four images exist that carry the fixed packages; that check decides whether "fix" is a repin or a wait.

### Open items (for the user, Task 2)

| Item | What | Evidence | Recommendation |
|------|------|----------|----------------|
| 1 | cp-schema-registry:8.4.1, 8 HIGH | log lines 18 to 1431 of `build/closing/gate-remote-images.log` | accept for phase 5, repin when a rebuilt image exists |
| 2 | fluent-bit:5.2.1, 1 HIGH (glibc) | lines 1448 to 1473 | accept, same reason |
| 3 | strimzi/kafka:1.3.1-kafka-4.3.2, 10 + 1 HIGH | lines 1505 to 2207 | accept, same reason |
| 4 | strimzi/operator:1.3.1, 10 HIGH | lines 2208 to 2526 | accept, same reason |
| 5 | The CLAUDE.md sentence proposed in `05-16-SUMMARY.md` | the project CLAUDE.md line 19 still says "permanently in test mode" while `NONPROD.md` and the flag say otherwise | apply it; it is the user's to apply, I did not edit CLAUDE.md |

Items 1 to 4 share one cause (the glibc and OS-package advisories of the redhat and debian bases) and can be answered together.

## Left for the user: the old Middleware

Quick task 261215-opm renamed the Traefik middleware `stream-cap-key` to `total-streams-key`. The deploy applied the new one; the old one is still in `hsl-front`, unreferenced (`kubectl -n hsl-front get middleware` lists `stream-cap-key` at 29 h and `total-streams-key` at 33 s). I did not delete it. Delete command:

```
kubectl --context hsl-nonprod -n hsl-front delete middleware stream-cap-key
```

The upkeep CronJob (02:30 UTC) was not touched or triggered.

## Edge accounting of the phase (13 = 10 + 3)

The edge report listed 13 applicable items.

**10 resolved (explicit), as truths:**
1. SPIKE-05 adjacency (plan 05-09)
2. SPIKE-05 ordering (05-09)
3. SPIKE-05 concurrency (05-09)
4. SPIKE-05 empty (05-08)
5. SPIKE-05 idempotency (05-07)
6. HIST-02 adjacency (05-10)
7. HIST-02 empty (05-10)
8. HIST-02 ordering (05-10)
9. HIST-02 concurrency (interrupted: the hard kill during archiving of 05-12; beside an upkeep commit: SPIKE-05's overlapping-commit reading of 05-09)
10. HIST-06 concurrency (interrupted: the run-twice case of 05-13; in parallel: `concurrencyPolicy: Forbid` of 05-14)

**3 unclassified, left unresolved as flagged assumptions:** HIST-01 (05-07), HIST-04 (05-08), HIST-05 (05-12).

13 = 10 + 3. I copied this from the plan; I did not re-derive it from the edge report in this run.

## The three reviews: the phase verification step's, not this plan's

CLAUDE.md names them for the phase verification step, which reaches them through `agent_skills` in `.planning/config.json`. None was run here. All three are measured over `01f7656d5c6dbc7eb8e73e9e7b70a2aae789e92c..HEAD`:

- `/review-tests --depth full` over every test file the phase added ("Test tasks"); its FAIL findings are fixed or accepted by the user before the phase closes.
- `/rushmore review` over the phase's diff, given the preset path `/home/andre/dev/custom-ai-skills/docs/reference/engineering-preferences/ENGINEERING_PREFERENCES.md`; BLOCKER and ERROR findings are fixed or accepted, WARNING findings are listed in the SUMMARY of the plan that caused them.
- `/review-comments` (diff scope, against the base commit); each verdict other than `keep` is applied or accepted.

Also not run: `rushmore update` (05-16 changed the Constitution by one token without it; CLAUDE.md asks for it before shipping a phase that changed lint, test, CI or deploy config, and the phase did add such config).

## Deviations from Plan

None. No fix commit was made, because the one failure is not the phase's.

- One stray empty file `build/closing/log-.txt` came from a zsh word-splitting slip in my own log command; it was moved with `trash-put` (my first attempt used `rm`, which the machine's hook blocked, and I did not retry another spelling). `build/` is gitignored.

## Dispositions

Task 2 answered by the user on 2026-12-15 with the single word "approved", given to a decision that put each item with its recommendation and said that no reply meant the recommended option on every item.

- Items 1 to 4 (`cp-schema-registry:8.4.1`, `fluent-bit:5.2.1`, `strimzi/kafka:1.3.1-kafka-4.3.2`, `strimzi/operator:1.3.1`): **accepted** for phase 5, to be repinned when an image with the fixes exists. Nobody has checked whether fixed upstream tags exist. They carry into Phase 6 as known debt, with the evidence in `build/closing/gate-remote-images.log` (gitignored).
- Item 5 (`CLAUDE.md` line 19, "permanently in test mode"): **fixed** by applying the sentence proposed in `05-16-SUMMARY.md`, in the commit that records these dispositions.
- Not changed: the old `stream-cap-key` Middleware is still in `hsl-front`; the user did not ask for its deletion.

## Known Stubs

None.

## Threat Flags

None. No code, manifest or config changed in this plan. T-05-42: each disposition names its evidence above; the items name "awaiting the user". T-05-SC: nothing installed.

## Self-Check

PASSED for what this plan wrote: the SUMMARY exists, and every command in the table has its log in `build/closing/`. No plan commits exist to check (`commits: 0`).
