---
phase: 05-history-capture
plan: 05
subsystem: infra
tags: [flipt, feature-flag, kubernetes, kustomize, fish, trivy, port-forward, nonprod]

requires:
  - phase: 05-history-capture
    provides: "05-01: approval of Flipt v2.14.2 by digest; 05-04: the ingest reads live-feed through FLAG_SERVICE_URL and switches brokers while running"
provides:
  - "Flipt on nonprod: ClusterIP Service flipt:8080, flags on the claim flipt-flags"
  - "The deploy creates the boolean flag live-feed, off, only when it is absent, and checks the newest broker_selected line against it"
  - "cluster.fish run refuses with status 1 while live-feed is on or cannot be read"
  - "cluster.fish open forwards Flipt's page to 127.0.0.1:18080 ([nonprod] flag_service_port); close ends it"
affects: [05-07, 05-10, 05-14, 05-15, 05-16]

actuals:
  tokens: 8611
  tasks: 2
  commits: 2
plan_head_before: a923f7130641d71c01e80882b69410ffa9425560
plan_head_after: 4298909e4710e60969b7d9ee947de8d6b5b4ed3f

tech-stack:
  added: ["Flipt v2.14.2 (docker.flipt.io/flipt/flipt, by digest)"]
  patterns:
    - "A third-party HTTP API on nonprod is read and seeded through the API server's service proxy, so it needs no port outside the cluster"
    - "A forward that outlives its command is kept by PID file, checked by its command line and by asking the page, and ended by close"

key-files:
  created:
    - deploy/base/flipt/deployment.yaml
    - deploy/base/flipt/live-feed-flag.json
    - scripts/cluster/lifecycle/feed_flag.fish
  modified:
    - scripts/cluster/lifecycle/deploy.fish
    - scripts/cluster/lifecycle/run.fish
    - scripts/cluster/lifecycle/tunnel.fish
    - scripts/cluster/cluster.fish
    - deploy/overlays/nonprod/2-platform/kustomization.yaml
    - deploy/overlays/nonprod/3-services/kustomization.yaml
    - project.toml
    - mise.toml
    - .trivyignore.yaml
    - docs/engineering-practices/SECURITY.md

key-decisions:
  - "flag_forward_open reuses a running forward only when the page answers: a forward stays alive and useless after its pod is replaced"
  - "The D-14 acceptance of Flipt's findings is recorded as an exception in SECURITY.md, with five entries narrowed to the image until 2027-03-31"
  - "The flag is changed by PUT on the resources collection with the whole payload; a payload without the description erases it"

requirements-completed: [SC-9]

coverage:
  - id: D1
    description: "Flipt runs on nonprod and turning live-feed on and off moves the ingest between HSL's broker and the test broker, and the console stream carries HSL vehicles while on"
    requirement: SC-9
    verification:
      - kind: other
        ref: "mise run nonprod:deploy; kubectl replace --raw on the flag; ingest broker_selected lines; mise run nonprod:stream 10"
        status: pass
    human_judgment: false
  - id: D2
    description: "A deploy keeps the flag: with it on, the next deploy left it on and passed its broker stage in live mode"
    requirement: SC-9
    verification:
      - kind: other
        ref: "mise run nonprod:deploy with live-feed on (exit 0)"
        status: pass
    human_judgment: false
  - id: D3
    description: "nonprod:run refuses while live-feed is on or unreadable and runs while it is off"
    requirement: SC-9
    verification:
      - kind: manual_procedural
        ref: "mise run nonprod:run -- true: on exit 1, off exit 0, Flipt at 0 replicas exit 1"
        status: pass
    human_judgment: false
  - id: D4
    description: "open forwards Flipt's page on 127.0.0.1 only and close ends the forward"
    requirement: SC-9
    verification:
      - kind: manual_procedural
        ref: "mise run nonprod:open then curl exit 0; mise run nonprod:close then curl exit 7"
        status: pass
    human_judgment: false
  - id: D5
    description: "A person flips live-feed by clicking in Flipt's page"
    requirement: SC-9
    verification:
      - kind: automated_ui
        ref: "Playwright MCP, a visible Chrome window under WSL, http://127.0.0.1:18080"
        status: pass
    human_judgment: true
    rationale: "Clicked by automation in a window inside WSL, not by the user in their own browser."
  - id: D6
    description: "The Flipt image has no HIGH or CRITICAL finding outside .trivyignore.yaml"
    verification:
      - kind: other
        ref: "trivy image of the pinned Flipt reference (exit 0); its two targets read 0 in gate:remote-images"
        status: pass
    human_judgment: false
  - id: D7
    description: "The page-load browser project passes after this plan's deploy changes"
    verification:
      - kind: e2e
        ref: "mise run browser:page-load (11 passed, exit 0)"
        status: pass
    human_judgment: false

duration: 34min
completed: 2026-12-14
status: complete
---

# Phase 5 Plan 5: Flipt on nonprod Summary

**Flipt now runs on nonprod, and its flag `live-feed` moves the ingest between the test broker and HSL's live feed; a deploy keeps the flag, test runs refuse while it is on, and its page is reached only through the tunnel.**

One plan verify command does not pass: `mise run gate:remote-images` exits 1 on four images this plan did not touch (see Issues Encountered).

## Performance

- **Duration:** about 34 min
- **Started:** 2026-12-14T00:14:44Z
- **Completed:** 2026-12-14T00:48Z
- **Tasks:** 2
- **Files changed:** 18 (`git diff --stat` over the two commits)

## Readings on nonprod (UTC)

| Step | Reading |
| --- | --- |
| First deploy | `live-feed created, off`; the API reads `enabled=false`; newest `broker_selected` is `mosquitto` |
| Flag turned on through the API, 00:26:52 | `broker_selected` `mqtt.hsl.fi` at 00:26:54. `nonprod:stream 10`: 386 events, 382 of them `vehicle-position`; operators seen in the printed lines 0012, 0017, 0018, 0022, 0040, 0060, 0090, none 9000 |
| Second deploy, flag on | `live-feed exists and is left as it is`; broker stage: `live-feed is on`, `mqtt.hsl.fi`; exit 0; the API reads `enabled=true` afterwards |
| Flag turned off | newest `broker_selected` is `mosquitto` (00:34:28) |
| Third deploy, after the Task 1 commit | exit 0, `live-feed is off`, `mosquitto` |

## Violating and clean runs

| Case | Result |
| --- | --- |
| `nonprod:run -- true`, flag on (set by clicking) | exit 1, `refused: nonprod reads HSL's live feed (live-feed is on) ...` |
| `nonprod:run -- true`, flag off | exit 0, `live-feed is off`, healthy after 2 s |
| `nonprod:run -- true`, Flipt at 0 replicas | exit 1, `refused: the live-feed flag could not be read`; scaled back to 1, flag still off |
| `nonprod:open` | `curl http://127.0.0.1:18080` exit 0; the listener is `127.0.0.1:18080` only |
| `nonprod:close` | the same `curl` exit 7; the forward's process is gone; a second close exits 0 |
| `nonprod:open` again after the pod was replaced | the old forward answered nothing (curl 52); `open` restarted it, curl 0 |
| `nonprod:open` with port 18080 taken | exit 1, names the holder |

**Flip by clicking:** in Flipt's page, reached only through 127.0.0.1:18080, the "Default Value" switch and "Update" turned the flag on (ingest on `mqtt.hsl.fi` at 00:44:05) and off (`mosquitto` at 00:44:11). The window was a visible Chrome driven by Playwright under WSL, not the user's own browser.

## Task Commits

1. **Task 1 (tracer): Flipt, the seed, the flag-aware deploy** - `23fe070` (feat)
2. **Task 2: the refusal in run, the page forward** - `4298909` (feat)

Tracer gate: `nonprod:deploy` re-run after the commit exited 0, so Task 2 went ahead. The second verify command, `gate:remote-images`, was already known to fail on other images.

## Verification

| Check | Result |
| --- | --- |
| `mise run nonprod:deploy` | exit 0, three times |
| `mise run gate:remote-images` | **exit 1**; Flipt 0 findings, four other images fail |
| `mise run gate:fast` | passed, run by the pre-commit hook on each commit, `workload-platform` and `exposed-services` included |
| `kustomize build` of `overlays/services` for `FLAG_SERVICE_URL` | no match, exit 1 |
| the same of `overlays/nonprod/3-services` | 1 |
| `fish -n` of the changed scripts | clean |
| `rg 'flag_service_port = 18080' project.toml` | one line |
| `mise run browser:page-load` with the flag off | 11 passed, exit 0 |

No unit test was added: these are manifests and scripts that drive the cluster, and they were run for real. No review skill was run here; the phase's code reviewer and verification step own them.

## Decisions Made

See `key-decisions` above. Otherwise the plan was followed.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] A dead forward is restarted**
- **Found during:** Task 2
- **Issue:** the plan reuses a forward whose PID is running. After a pod replacement the process stays and the page is dead.
- **Fix:** `open` also asks the page, and `_flag_forward_pid` checks the PID's command line before anything is killed.
- **Committed in:** `4298909`

**2. [Rule 3 - Blocking] `open` and `close` need kubectl**
- **Fix:** `ensure_tools` of those two subcommands names `kubectl`.
- **Committed in:** `4298909`

**3. [CLAUDE.md] The exception and the trusted-registry statement are written down**
- **Issue:** the Constitution accepts a finding with a fix only as a recorded exception, and the KSV-0125 entry would have covered Flipt under a statement naming only quay.io and docker.io.
- **Fix:** an exception in `SECURITY.md`, the ignore file's header points there, and KSV-0125 names docker.flipt.io.
- **Committed in:** `23fe070`

**4. Differences in wording from the plan**
- The new flag stage makes the deploy 11 stages, so the plan's stage 9 is stage 10, `broker`; its function is `ingest_names_broker`.
- The plan's "`kubectl replace --raw` on the flag resource" is a PUT on the resources collection: Flipt v2 updates there.
- The header of `cluster.fish` no longer says nonprod is always in test mode.

**Total deviations:** 4 (1 missing critical, 1 blocking, 1 project rule, 1 wording).
**Impact on plan:** the behaviour is the plan's.

## Issues Encountered

- **`gate:remote-images` fails.** Schema Registry 8.4.1 (8 HIGH), Strimzi Kafka 1.3.1 (10, plus 1 in its Kafka exporter), Strimzi operator 1.3.1 (10) and Fluent Bit 5.2.1 (1) have findings with a fix: CVE-2026-107494, -116591, -124709, -124851, -136270, -82049. Nothing was accepted or bumped for them. Recorded in `deferred-items.md` and as open entry 16 of `WINDOWS.md`, which blocks a ship.
- Flipt's unfixed `go-jose/v3` finding (05-01) has no ignore entry: `ignore-unfixed` hides it from the gate, so D-14's expiry does not bring it back.
- The first deploy spent 170 s in its tunnel stage; later ones opened or found the tunnel at once. Cause not looked at.
- The scheduled scan workflow pulls Flipt from `docker.flipt.io`, which refused an unauthenticated remote scan for its rate limit in 05-01. The scans here read the local copy, so CI was not verified.

## Known limits

- `run` reads the flag once, before the command. A person who turns it on during a run is not stopped, and the test vehicles already published stay on the page beside live ones until they age out.

## Threat Flags

| Flag | File | Description |
|------|------|-------------|
| threat_flag: third-party request | deploy/base/flipt/deployment.yaml | Flipt's page makes the opening browser fetch `https://app.formbricks.com/api/packages/website` (seen in the console, refused by CORS). `telemetry_enabled: false` did not stop it |

## User Setup Required

None.

## Next Phase Readiness

Nonprod is left with `live-feed` off and the tunnel closed. 05-15 and 05-16 write the flag into the Constitution, NONPROD.md and the other documents, which still describe a permanent test mode. The deploy now has 11 stages, for plans that add one.

---
*Phase: 05-history-capture*
*Completed: 2026-12-14*

## Self-Check: PASSED

The three created files named under `key-files` exist and both task commits are ancestors of HEAD. This checks files and commits only; the failing `gate:remote-images` above stands.
