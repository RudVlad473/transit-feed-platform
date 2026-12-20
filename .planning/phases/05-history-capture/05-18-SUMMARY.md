---
phase: 05-history-capture
plan: 18
subsystem: infra
tags: [traefik, acme, letsencrypt, rate-limit, sse, networkpolicy, playwright, adr]

requires:
  - phase: 05-history-capture
    provides: "05-06's public front on a staging certificate, with its routes and limits; 05-03's stream reconnect"
provides:
  - "https://nonprod.hsl-rudvlad473.duckdns.org/ with a Let's Encrypt production certificate that a restart and a deploy keep"
  - "Measured readings of every public limit, a 5 minute stream, the isolation of the Traefik pod and its memory"
  - "Playwright baseURL overridable by CONSOLE_BASE_URL; page-load passing against the public URL"
  - "ADR-tech-0016's amendment: the limits are Traefik middlewares, no servlet filter"
affects: [05-15, 05-16]

# chars/4 over the diff outside .planning (8,814 characters).
actuals:
  tokens: 2204
  tasks: 3
  commits: 3
plan_head_before: c8b0772446685fdf1410beb7f55bd74d035beb10
plan_head_after: a393600499c90598876ad8ca5260930f9b5b3b94

tech-stack:
  added: []
  patterns:
    - "A Traefik middleware counts per route that names it, so two routes give one address two request rates"

key-files:
  created: []
  modified:
    - deploy/base/traefik/deployment.yaml
    - deploy/overlays/nonprod/4-front/middlewares.yaml
    - tests/browser/playwright.config.ts
    - docs/adr/tech/0016-abuse-protection-bucket4j.md
    - docs/stack/CONVENTIONS.md
    - .planning/PROJECT.md
    - .planning/todos/done/2026-12-10-give-nonprod-a-duck-dns-url.md

key-decisions:
  - "No limit's number changed: each rejected at its number and no reading asked for another one"
  - "Traefik's memory limit stays 128Mi: the peak was 76.6 MiB, under the plan's 96 MiB line"
  - "Each public route counts its own request rate (measured), so one address can send 10 requests a second on each of the two routes"

requirements-completed: [SC-8]

coverage:
  - id: D1
    description: "The public URL carries a Let's Encrypt production certificate that a restart and a deploy keep"
    requirement: "SC-8"
    verification:
      - kind: other
        ref: "openssl s_client serial and issuer, and sha256 of /data/acme.json, before and after rollout restart and nonprod:deploy"
        status: pass
    human_judgment: false
  - id: D2
    description: "Each limit rejects past its number while another address is served (D-09)"
    requirement: "SC-8"
    verification:
      - kind: other
        ref: "curl from two addresses, and 13 to 14 PROXY-protocol visitors from netcup-hsl (Task 2 readings)"
        status: pass
    human_judgment: false
  - id: D3
    description: "A public stream delivers events as they are published and is open after 5 minutes"
    verification:
      - kind: other
        ref: "curl -sN --max-time 320 on the public stream while publishing (254 events, largest gap 6.59 s)"
        status: pass
    human_judgment: false
  - id: D4
    description: "From the Traefik pod console-server answers, and Flipt and the Schema Registry do not"
    verification:
      - kind: other
        ref: "wget from the traefik pod, with the same wget from prometheus-0 as control"
        status: pass
    human_judgment: false
  - id: D5
    description: "Traefik's memory peak is under its limit and the node container under 6 GiB"
    verification:
      - kind: other
        ref: "cat /sys/fs/cgroup/memory.peak in the pod; docker stats k3d-hsl-server-0"
        status: pass
    human_judgment: false
  - id: D6
    description: "The page-load project passes against the public URL with no 429"
    requirement: "SC-8"
    verification:
      - kind: e2e
        ref: "CONSOLE_BASE_URL=https://nonprod.hsl-rudvlad473.duckdns.org playwright test --project=page-load"
        status: pass
    human_judgment: false
  - id: D7
    description: "The open public page resumes after console-server restarts"
    verification:
      - kind: manual_procedural
        ref: "visible Chromium window inside WSL through tests/browser/look.ts, stream watched over DevTools"
        status: pass
    human_judgment: true
    rationale: "A window inside WSL is not the user's own browser."
  - id: D8
    description: "ADR-tech-0016 records the limits as Traefik middlewares with their numbers"
    verification: []
    human_judgment: true
    rationale: "Whether the text says the decision rightly is a reading of a document."

duration: 34min
completed: 2026-12-14
status: complete
---

# Phase 5 Plan 18: Production certificate, measured limits and the public URL in the tests

**The public URL now has a Let's Encrypt production certificate that a restart and a deploy keep, every limit was seen to reject, the page-load project passes against it, and ADR-tech-0016 says the limits are Traefik's.**

## Performance

- **Duration:** 34 min
- **Started:** 2026-12-14T13:15:27Z
- **Completed:** 2026-12-14T13:49Z
- **Tasks:** 3
- **Files modified:** 7

All times below are UTC on 2026-12-14. `URL` is `https://nonprod.hsl-rudvlad473.duckdns.org/api/v1/vehicle-positions/stream` and `H` is its host.

## Task 1: the certificate

The precondition held (05-06's SUMMARY records the 200 and the visitor's address). Issuer and serial were read with `openssl s_client -connect H:443 -servername H | openssl x509 -noout -issuer -serial`; the storage file with `stat -c '%a %s %Y'` and `sha256sum` in the Traefik pod.

| When | Issuer | Serial | Storage file |
| --- | --- | --- | --- |
| Staging, before (13:15) | `(STAGING) Ersatz Emmer YR2` | `2CF3281E193E237A67E70B97CA84200659DD` | `acme-staging.json`, 600, `657176d9...` |
| after `rollout restart deploy/traefik` (13:16) | same | same | unchanged |
| after `mise run nonprod:deploy` (13:17) | same | same | unchanged |
| Production, first deploy (13:18) | `C=US, O=Let's Encrypt, CN=YR1` | `05F0FB4A5AFF69093002D9DE4FEA369925E6` | `acme.json`, 600, `e5cba62d...` |
| after `rollout restart` (13:19) | same | same | unchanged |
| after `nonprod:deploy` (13:20) | same | same | unchanged |

- Production issuer line: `issuer=C=US, O=Let's Encrypt, CN=YR1`. The chain is YR1, Root YR, ISRG Root X1; verify code 0; valid to 2027-03-14 12:20:16.
- Traefik's log held no line other than access lines after each step, so no permission error. It logs only errors at its level, so a successful order would write nothing: the unchanged serial and file are the evidence that none was placed.
- The deploys left the Traefik pod running, since its spec had not changed. The restarts are what replaced it.
- The production order was placed once and succeeded. No e-mail address was asked for.

## Task 2: readings through the public URL

This machine is `<this machine's address>` and netcup-hsl is `62.83.180.214` in Traefik's access log.

### Streams of one visitor (13:24)

| Step | Command | Result |
| --- | --- | --- |
| Hold four | `curl -sN URL` four times in the background | four `HTTP/2 200` |
| Fifth | `curl -s -o /dev/null -w '%{http_code}' --max-time 3 URL` | 429 |
| Other address | `ssh netcup-hsl "curl -sN --max-time 20 -D - URL"` | 200, one backlog frame, 2 heartbeats |
| Fifth again | as above | 429 |
| End one of the four, then ask | `kill`, then as above | 200, `text/event-stream` |

### Other spellings, asked while four streams were held

None reached the stream without its caps. `curl --path-as-is` was used.

| Spelling | Answer |
| --- | --- |
| `stream?x=1`, `%73tream`, `./stream`, `x/../stream`, `%2e/stream`, `x/%2e%2e/stream`, doubled slashes | 429 (the capped route) |
| Host in capitals, with a trailing dot, with port 12345; forged `X-Forwarded-For` or `X-Real-Ip`; HTTP/1.1; `POST` | 429 |
| `stream;x=1`, `stream;`, `/api;x=1/...` | 404 from Traefik |
| `stream%3Bx`, `stream/`, `STREAM`, `stream%20`, `stream%23`, `stream%3F`, `%2573tream`, `stream.`, `stream.json` | 404 from console-server |
| `stream%2F`, `%00`, encoded `/` in the path, backslash forms | 400 |
| the path on port 80 | 301 |

### Request rate (13:25 to 13:27)

- Burst: `seq 1 500 | xargs -P 20 -I{} curl ... https://H/` from 13:25:42 to 13:26:02 gave 246 of 200 and 254 of 429. The access log's 254 429 lines all carry `<this machine's address>`, the first at 13:25:44.
- One request from netcup-hsl at 13:25:48, inside the burst, got 200. An earlier run (193 and 307) is not counted for this: the netcup-hsl request came one second before the first 429.
- Per route: `curl --parallel --parallel-max 40 "https://H/?n=[1-100]"` used up the burst (41 of 200, 59 of 429); at once, `curl --parallel --parallel-max 4 -X OPTIONS "URL?n=[1-30]"` got 30 of 200, and 30 more requests for `/` got 10 of 200 and 20 of 429.
- The plan's verify command (`seq 1 200 | xargs -P 100 ...`) counted 112 answers of 429.

### Streams in total (13:27:49 to 13:29:42)

Run on netcup-hsl, each visitor as `curl -sN --haproxy-clientip 203.0.113.N --resolve H:30443:172.18.0.3 https://H:30443/api/v1/vehicle-positions/stream`, four per visitor.

| Step | Result |
| --- | --- |
| Run 1: 13 visitors at once | 50 of 200, 2 of 429 |
| While held, a 14th visitor's four with `Host: H:12345` | four 429 |
| While held, the 14th with `Host: H`, capitals, a trailing dot, its own `X-Stream-Cap`, `Connection: X-Stream-Cap` | 429 each |
| After run 1 ended, the 14th | 200 |
| Run 2: 12 visitors, then the 13th with `Host: H:12345` | 50 of 200, 2 of 429 (the 13th: 2 and 2) |

The access log shows 50 streams from `203.0.113.0/24` that ran over 60 s.

### A 5 minute stream (13:30:18 to 13:35:38)

`curl -sN --max-time 320 URL`, each line stamped on arrival, while `burst-with-duplicates.json` was published again and again under `mise run nonprod:run` (42 publishes, 0 failed).

- 200, first byte after 0.27 s; backlog at 0.28 s.
- 254 `vehicle-position` events, the first at 1.83 s and the last at 316.96 s; 22 to 25 in each 30 s window up to 300 s; largest gap 6.59 s. 23 heartbeats.
- curl exit 28 at 320 s: the client ended it, the stream was still open.

### Isolation (13:33)

| From the Traefik pod | Result | Control from `prometheus-0` |
| --- | --- | --- |
| `wget console-server.hsl-platform:8080/livez` | `{"status":"UP"}` | not needed |
| `wget flipt.hsl-platform:8080` | connection refused | answers |
| `wget schema-registry.hsl-platform:8081` | connection refused | answers |
| `wget console-server-metrics.hsl-platform:8081/actuator/health` | connection refused | answers |

Both blocked names resolve from the Traefik pod. The plan expected a timeout; the cluster's policy rejects instead.

Publicly, `/dashboard/`, `/api/rawdata`, `/api/overview`, `/ping`, `/metrics` and `/actuator...` answer 404 from console-server, so no Traefik dashboard or API and no actuator. `/livez` and `/readyz` answer 200 with `{"status":"UP"}`: console-server publishes them on 8080 on purpose (`add-additional-paths`).

### Memory

| Reading | Traefik `memory.peak` (limit 128 MiB) | `k3d-hsl-server-0` (cap 6 GiB) |
| --- | --- | --- |
| 2026-12-12, before the install (05-06's research) | none | 4.459 GiB |
| 13:28:40, 50 streams open and a burst running | 69.5 MiB (72,830,976 B) | 4.374 GiB |
| 13:35:57, after all of Task 2 | 76.6 MiB (80,310,272 B); `memory.events` max 0, oom 0 | 4.594 GiB |

The peak counts from the pod's start at 13:19, so it includes the earlier bursts.

## Task 3: the tests use the URL

- Public (13:37:52 to 13:39:14): `mise run nonprod:run -- env CONSOLE_BASE_URL=https://H pnpm --dir tests/browser exec playwright test --project=page-load`, 11 passed, none skipped. The access log holds 168 requests from this machine in those minutes, all 200, and no 429 from any address.
- Tunnel: `mise run browser:page-load`, 11 passed (13:39 to 13:40).
- `pnpm --dir tests/browser run lint` and `exec tsc6 --noEmit`: exit 0.

### The open page across a restart

A visible Chromium window inside WSL, **not the user's own browser**, on the public URL, the stream watched over DevTools.

| Time | Event |
| --- | --- |
| 13:42:37 | stream answered 200, backlog |
| 13:42:46 | `rollout restart deploy/console-server` |
| 13:43:13 | new pod Ready; the old stream finished |
| 13:43:16.8 | stream requested again, 200, backlog: about 3.8 s after readiness |
| 13:43:39 | after publishing, `vehicle-position` events again (7) |

The old stream ended cleanly, so the browser's own `EventSource` retry reopened it. Plan 05-03's reconnect, which acts only on a refused answer, was not used. To see it through the proxy, a second run held this address's four streams and then opened the page (13:44): the page got 429 five times, 3 s apart, and 200 as soon as the four ended. A 502 was not produced.

## Task Commits

1. **Task 1: The certificate survives a redeploy on the staging CA, then comes from the production CA** - `8a9c60a` (feat)
2. **Task 2: The limits, the stream, the isolation and the memory are measured through the public URL** - `b65161b` (docs; its only change is a comment, the readings are above)
3. **Task 3: The page-load project passes against the public URL, ADR-tech-0016 records the limits, and the todo is closed** - `a393600` (feat)

## Decisions Made

No limit and no memory limit changed. See `key-decisions`.

## Deviations from Plan

**1. [Rule 2 - Stale statements] Two documents outside the plan's list still named the Bucket4j filter**
- **Found during:** Task 3
- **Issue:** `docs/stack/CONVENTIONS.md` required every state-changing endpoint to pass the filter, with tests that do not exist, and `.planning/PROJECT.md` summarised the old ADR. Neither 05-15 nor 05-16 sweeps them. 05-15 already covers the Constitution's line.
- **Fix:** both say what the amendment says.
- **Committed in:** `a393600`

**2. [Plan expectation] The blocked services refuse instead of timing out**
- **Found during:** Task 2
- **Fix:** none; the control from `prometheus-0` shows the services are up, so the refusal is the policy's.

**3. [Added reading] 05-03's reconnect was checked with a 429**
- **Found during:** Task 3
- **Issue:** the restart the plan asks for does not reach that code.
- **Fix:** the second window run above. No file changed.

**Total deviations:** 3 (1 documentation, 1 plan expectation, 1 added check).
**Impact on plan:** none on scope.

## Issues Encountered

- **The staging storage file is still on the claim.** `/data/acme-staging.json` is no longer read. Removing it was stopped by this machine's guard against `rm`, and I did not work around it.
- The `rushmore` review and `review-comments` of this diff (CLAUDE.md, Review) were not run by this executor; the phase's code review and verification run them.
- `gate:remote-images` was not run; its four findings in [deferred-items.md](deferred-items.md) stand.

## For the user

- One address can send 10 requests a second to the stream route and another 10 to everything else.
- 13 addresses holding 4 streams each take all 50, and every other visitor then gets 429 on the stream. That is what a total cap does; it is written in the ADR.

## Known Stubs

None.

## User Setup Required

None.

## Next Phase Readiness

- 05-15 can name ADR-tech-0016's amendment in the Constitution's Seams line.
- 05-16 can take the measured limits from this file.
- Not seen yet: Traefik renewing the certificate, and whether the stream counts survive a reload of Traefik's routes while streams are open.

## Threat Flags

None beyond the plan's register.

## Self-Check: PASSED

Commits `8a9c60a`, `b65161b` and `a393600` are ancestors of HEAD, and every file under `key-files` exists.
