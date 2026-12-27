# Phase 7: choices made without the user

<!-- markdownlint-disable MD013 -->

The run is unattended: design decisions are the agent's and are listed here to be changed afterwards. D-01 to D-16 are in
[07-CONTEXT.md](07-CONTEXT.md). The MA entries below were taken while planning (2026-12-27); a plan that takes another
one appends it under its own heading, and a plan that finds one of these wrong changes the line and says why.

## Needs the user's word

| What | Why it waits | What happens without it |
| --- | --- | --- |
| Accepting a finding of a scan or of a review | SECURITY.md and CLAUDE.md give that to the user | It is fixed, or it is listed as open and the phase does not close on it |
| Deleting nonprod's cluster `hsl` or prod's | It cannot be undone | No plan does it (MA-02) |

## Decided by the orchestrator after the plan check

On 2026-12-27 the orchestrator settled two questions the first plans had left to the user. It quoted the user as saying "use best judgments for actions that need decisions". The planner has that sentence from the orchestrator's message and has not seen the user's own.

- **MA-02:** nonprod's cluster is not deleted. "From a clean host" is shown on a second cluster while nonprod is stopped, and only the second one is deleted.
- **MA-34:** `nonprod:live-feed on 15` may run for the acceptance look, with its off-timer, and is checked off afterwards. The plans of 06.2 had listed it as not granted.

## Worth a look first

- MA-02: while the acceptance test runs, nonprod is stopped and its public name leads to the second cluster. A stop empties its Kafka topics, which hold test data; everything else stays.
- MA-03: Grafana and LikeC4 are installed without a second approval, because the user asked for both by name.
- MA-12: verbs added to the naming list.
- MA-15 to MA-19: the parameters all keep their values, two of them although the day did not settle them.
- MA-33: the package audit flagged LikeC4 for the age of its newest version. The run takes a version that clears the flag instead of asking a person.

## Rules every plan of this phase follows

- One plan at a time. Commit only the paths the plan touched, with the pre-commit gate; never `--no-verify`.
- `main` is pushed once, in plan 07-21: every push of it is a release to prod. Until then a push goes to the branch `phase-07`, to `diagrams`, or through `nonprod:deploy-page` to `console-nonprod`, after gitleaks has read the commits `origin/main` lacks.
- Nonprod's page on Vercel is the commit of the last `mise run nonprod:deploy-page`. It runs before every look at that page, and the look starts only when the page's meta tag `commit` names HEAD.
- Prod is read, never written. No plan before 07-21 changes it.
- A measurement runs once. What it cannot settle is written down as not verified (D-04).
- A command whose output is worth keeping runs through `mise run dev:log-command <log-name> -- <command>`.
- A look at a page or a dashboard uses a visible window; the result says it was a window inside WSL.
- The tree is the one phase 06.2 leaves: console-server serves an API and redirects `/`; the pages are on Vercel; `console-client` has no image. Read its summaries before trusting a path written here.

## Choices, by plan

| ID | Plan | Choice | Why | Alternatives and what they cost |
| --- | --- | --- | --- | --- |
| MA-01 | all | One push of `main`, at the end; the branch `phase-07` runs the same jobs before it | A push of `main` releases to prod, documents included | A push after the refactors: prod runs them earlier, one more release and one more restart of the processor |
| MA-02 (the orchestrator's) | 07-18 | "From a clean host" is shown on a second cluster `hsl-clean`, made from nothing and deleted afterwards. `hsl` is stopped meanwhile, since the two need the same three ports, and is started again on every way out | Nothing that existed before is deleted, and the criterion is still tried | Delete `hsl` and make it again: simpler scripts, and a week of test history, metrics, logs and the certificate are gone. Both nonprod clusters up at once: no downtime, but other ports for the tunnel, the image pushes and the tests, and three nodes whose caps add up to 24,832 MiB on a server of 15,998 MiB |
| MA-03 | 07-12, 07-16 | SECURITY.md asks for a human's approval of a new artifact. The user's own requests are taken as that approval: Grafana (2026-12-19), LikeC4 (2026-12-18). The version follows D-14 | The run has no checkpoint, and the artifact is not the run's idea | Wait: criteria 4, 5 and 6 stay open |
| MA-04 | 07-01, 07-02 | Three ConfigMaps in place of one: `history-store-config` (the store's two addresses, all three pods), `history-reader-config` and `refinement-processor-config` (Kafka, registry, topics, health port) | The todo asks that only `stream` requires Kafka; one shared map would still hand the addresses to the other two | One map, and settings that ignore what they do not need: smaller diff, and the manifest still says the reader needs a broker |
| MA-05 | 07-01 | `cleaning_pass.py` goes to the history reader, `cleaning_rules.py` to `shared/cleaning/rules.py` | Only the reader imports the pass, and it takes the reader's row type | Both shared: `shared` would hold a type of the reader's |
| MA-06 | 07-01, 07-02 | The two health states part: each goes to its own pod | They share a file and nothing else | One shared file: a folder of `shared` that is no concept |
| MA-07 | 07-04 | An entity that needs another imports it through Feature-Sliced Design's cross-import API (`entities/<other>/@x/<this>.ts`) | The time cursor reads the vehicles' newest time and the server's clock. The installed Steiger plugin 0.8.2 knows the notation | Hand the values in from the widgets: no cross-import, and three hooks take arguments that every caller must fetch the same way |
| MA-08 | 07-05 | The legend's mode type, the map's notices and the attribution go to `widgets/vehicle-map` | The map and the legend both read the mode | An entity `legend`: a slice for one type |
| MA-09 | 07-06 | An image whose state needs an action (open, focused) is reached by the visual spec itself, with Playwright, before it takes the image | The committed images stay as they are and still guard the open and focused looks | Drop those images: fewer looks guarded. Stories with the state forced by props: the image shows a state no visitor reaches |
| MA-10 | 07-06 | The checks of a component are in `<component>.browser.test.tsx`, run by Vitest in Chromium at both sizes | The unit project runs `*.test.tsx` in jsdom, so the name must say which | Put them in `*.test.tsx` and split by folder: the runner would depend on where a file lies |
| MA-11 | 07-08 | The rule file `scripts/checks/ast-grep/rules/function-starts-with-verb.yml` holds the verb list; the check of the fish files reads the list out of it. The Router's table says what each verb means | One list. A rule a tool enforces is defined by the tool's config (user, 2026-12-02) | The list in the Router, parsed by the gate: a document becomes code |
| MA-12 | 07-08 | Added: `wait`, `run`, `install`, `hold`, `read` (D-10), and `start`, `stop`, `register`, `render`, `count`, `clean`, `log`, `add`, `decode`, `encode`, `seed`, `close`. A verb is added when two functions or more use it, or it is half of a pair, and no listed verb means the same; every other function is renamed | Read from the first words of 94 fish functions and about 270 Python ones on 2026-12-27 | Only D-10's five: about 40 more renames, some to a worse word |
| MA-13 | 07-08 | The verb rule leaves out test folders, `main`, dunders, properties, pytest fixtures and the names a framework calls. The `Enum` rule covers tests | The todo counted without tests, and a test's helper is read where it is used | Tests too: about 200 more renames for no reader |
| MA-14 | 07-10 | A property test of one source file joins that file's test file, as a group, where the runner allows it; a flow test keeps its own file, and so does a test that needs another tier | `X-08` counts files per tier, and a property test is a unit test | Keep `<Noun>PropertyTest` as a file of its own: a second file for one source file, which the rule forbids |
| MA-15 | 07-11 | Lateness limit stays 180 s | 0.144% Late on the measured day against the 0.1% line, which needs 529 s. A report over three minutes old moves no vehicle on a live map, and the raw log and the history keep it | 529 s or 600 s: 0.1% or less, and a Vehicle's old buffered reports reach the map and skew the latency meter, the reason the limit exists |
| MA-16 | 07-11 | Vehicle age limit stays 30 s | 0.030% of a Vehicle's gaps are longer. Whether those were running Vehicles is not verified | 60 s: 2,658 fewer removals in the day (of 17,962 longer gaps), and a Vehicle that ended its run stays twice as long |
| MA-17 | 07-11 | Staleness threshold stays 10 s | 21 of 17,280 samples above it, 7 episodes | Lower: the banner would show on the 3 s to 5 s tail of a normal day |
| MA-18 | 07-11 | The Delay bound stays 7,200 s, marked as not verified | Delays reach right up to it, and the day's data stops at it | Raise it: may let bad data through; the data cannot say. Settling it needs the unbounded values, which nothing records |
| MA-19 | 07-11, 07-14 | End-to-end p95 stays "under 5 s" and is stated over a day; the lag target stays "under 10 s" and gets its reading from the 1x cell of the benchmark | p95 was 4.54 s over the day and above 5 s in 28 of 288 five-minute windows | Hold the target in every window: missed today, and the platform would need work this phase does not hold |
| MA-20 | 07-13 | Load is made by more Vehicles, not by faster time: the capture's own pace, a share of its Vehicles for 1x and copies under new vehicle numbers for 5x and 10x | The cleaning rules read times and positions, so compressed time would make them drop almost everything | Compressed time: simpler, and it measures the rules' drop path |
| MA-21 | 07-13 | The generator is a pod in nonprod, made for the run and deleted after | Through the SSH tunnel the tunnel would be measured | From this machine: no pod, and a ceiling nobody could name |
| MA-22 | 07-14 | A cell stops at once when prod suffers: its staleness above 10 s or its backlog above 10,000 records for a minute, or less than 1 GiB available on the server | Both clusters share the processor and the disk | No guard: a benchmark could stall the live page |
| MA-23 | 07-12 | Grafana lets anyone who reaches it look, and nobody change anything; it is reached only through the tunnel | D-05 asks for no new login | A login kept in `pass`: one more secret to make and rotate |
| MA-24 | 07-15 | Grafana goes to prod only if both hold: prod's highest node reading of 7 days plus Grafana's highest is at most 90% of prod's 8,448 MiB, and both nodes' highest plus the rest of the server is at most 90% of the server's 15,998 MiB (14,398). Nonprod's highest leaves out the benchmark's hours | The same rule 05.3 used, fixed before it is read | Count the benchmark: the sum then describes a load nobody runs |
| MA-25 | 07-16 | The model is a package of the pnpm workspace, `docs/diagrams/`, so LikeC4 is pinned in the one lockfile and scanned with it | The gate's scans already read that lockfile | A tool in `mise.toml`: no scan reads what npm installs there |
| MA-26 | 07-16 | The gate runs LikeC4's own check and format check. No script compares the model with the manifests | Existing tool before script (user, 2026-12-06), and the names follow the workloads' names, which a reviewer sees | A comparison script: catches a workload missing from the picture, and fails on each edit made on purpose |
| MA-27 | 07-17 | The Vercel project `hsl-diagrams` builds `main` and the branch `diagrams`. The branch is the way to see a change before a release, and gives the site before `main` is pushed | A mistake on Vercel then costs no second release to prod | `main` alone: its first build would come with the release |
| MA-28 | 07-16 | `mise run dev:render-diagram` goes with the last Mermaid file | No other file of the repository holds a Mermaid block | Keep it: a tool with nothing to render |
| MA-29 | 07-18 | The commands are `mise run nonprod:clean-cluster start` and `end`, as `live-feed on` and `off` are. `end` deletes `hsl-clean`, a name written in the script, and works from any state. The second node takes nonprod's name on the front network as an alias, so its public name, its page and the front proxy's files stay as they are | A way back that is a command of its own also works after a crash | One command that wraps the checks: they take the cluster lock themselves and would be refused. New routes in the front proxy: prod's public name goes through the same files |
| MA-30 | 07-13 | The load generator stays in the repository, with its command | Two spikes wrote one and threw it away; this is the third | A script in `build/`: nothing to keep up, and a fourth one the next time |
| MA-31 | 07-13, 07-14 | For the benchmark the test broker gets 1 CPU and 256 MiB in place of 250m and 64 MiB; the next deploy puts its limits back | It stands in for HSL's broker and is no part of the platform | Leave it: the stand-in may give way first, and the figure would be its own |
| MA-32 | 07-12 to 07-15 | Grafana goes to nonprod before the benchmark, and to prod after it | The cells are watched on its dashboards, and nonprod's memory sums then hold it, as criterion 6 asks | The benchmark first: the sums would lack Grafana |
| MA-33 | 07-16 | LikeC4's version: the newest one at least 7 days old for which the package audit no longer says `too-new`; otherwise 1.61.0 of 2026-11-14 | The audit flagged 1.62.0 for its age alone, and a flagged package would need a person before the install. The older version clears the reason | Install 1.62.0 as flagged: about a month newer, on nobody's word |
| MA-34 (the orchestrator's) | 07-18 | The acceptance look runs `nonprod:live-feed on 15` on the second cluster, turns it off after the look, and reads the flag, the off-timer and the ingest's broker afterwards | ACC-02 asks for live vehicles, and the timer ends the feed even if this machine goes away | The recorded hour replayed at 1x: no second reader on HSL's broker, and "live" stays not verified |
| MA-35 | 07-13, 07-14 | The slow clients count for ADR-tech-0009 only when at least eight were stalled at once for 60 s in total. The reading client connects first, the slow set is kept at 100, and opened, refused and closed ones are counted. Otherwise the trigger is not verified | The server sends to eight clients at once and closes one that stalls for 10 s, so a set opened once is soon gone and would prove nothing | 100 connections opened once: simpler, and a pass even when none of them ever stalled |
| MA-36 | 07-13 | The generator is tried at 5x and 10x for a minute against a broker nobody reads, before any cell. A message gets its time when it is sent | A cell runs once, so the generator's own limit has to be known before. Times written in advance would turn a slow generator into reports the cleaning drops as late | Only the 1x try on the platform: a 10x cell may then measure the generator |

## Found while planning

- `SECURITY.md` asks for a blocking checkpoint in a plan that adds an artifact, and this run has none (MA-03).
- The Router's row "test of one aspect" (`<Noun><Aspect>Test`) contradicts `X-08`; plan 07-10 removes it.
- `test_history_reader_integration.py` answered 404 on some CI runs (06.2 deferred items). It can block the release, so plan 07-03 looks for the cause once.
- The todo on OpenAPI and RFC 9457 carries `resolves_phase: 7` but is out of this phase (D-16). Plan 07-21 takes the line out before the phase is closed, or the closing would close it.
