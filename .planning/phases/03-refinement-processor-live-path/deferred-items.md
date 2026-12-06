# Deferred items, phase 3

Found while executing a plan, outside what the plan's changes caused, and not fixed there.

## From 03-01

- `gate.fish --fast` step `ruff` fails on `ruff format --check .` for two committed planning documents,
  `.planning/phases/03-refinement-processor-live-path/03-PATTERNS.md` (the Python block at line 63) and
  `03-RESEARCH.md` (the sketch under "Code Examples", about line 442). ruff formats Python blocks inside
  Markdown, and both blocks are written as sketches that are not ruff-formatted. Neither file was touched by
  plan 01, and `ruff check .` passes. A fix is to reformat the two blocks (or to exclude `.planning` from
  `ruff format`); it was not made here because those documents are the planner's and the researcher's.
  Resolved by the orchestrator in 03e2e5b (both blocks reformatted; `gate.fish --fast` passes).
- `gate.fish` has an `uv-lock-hfp-feed-ingest` step but none for the new workspace member
  `refinement-processor`. The root `uv lock --check` covers the one lock file, so nothing is unguarded today;
  a per-service step and the mypy, import-linter and pytest steps for the processor are the "Wave 0 Gaps" of
  `03-RESEARCH.md` and belong to the plan that writes the processor's code.

## From 03-11

- `cluster-smoke.spec.ts` case `the map zooms in under the pointer` failed on both attempts in the full run
  (`readMapView` returned null: "the map instance is reachable through the React fiber tree"), and passed
  alone on the same deployed build (`--grep "the map zooms in under the pointer"`, 1 passed, 3.3 m). Plan 10
  saw the same helper return null in a different case (`the map opens at the trips example's view`, flaky).
  The helper reads the deck.gl instance from React's fiber tree and the plan's change touches only the
  store and the stream, so this is a reading and not a finding: a run of the full spec on the commit before
  the plan (7 minutes of deploy) would settle it, and was not made.

## From 03-12

- The stack specs (`feed-burst.spec.ts`, `feed-properties.spec.ts`) were never run to a result. Five attempts
  at `cluster.fish run -- test_mode.fish run` or `test_mode.fish enter` failed before or at the first spec,
  for one reason: the host was out of memory (`free`: swap 2048 of 2048 MB used, 90 to 150 MB free, memory
  PSI `full avg60` 12.7 %, load 9 to 30) and the cluster's own pods were killed by their probes. Seen: the
  Schema Registry in CrashLoopBackOff (27 restarts; its liveness probe has `timeout=1s`, its pod gets exit
  143), `console-server` in CrashLoopBackOff (16 to 17 restarts) with the Registry down, and `hfp-feed-ingest`
  needing more than 180 s to roll out (`apply_test_overlay` and `restore_real_overlay` give it 180 s). Run
  3 got as far as 5 specs started, all failing at `page.goto` with `ERR_EMPTY_RESPONSE` because
  `console-server` was being restarted. The cause is the host, not the specs or the wait, but it is a reading:
  the specs' expected values (raw A 7 and B 4, Clean A 4 and B 3, trails of 4 and 3 points) are the plan's
  and have not been compared with a real run. To close: run `fish scripts/cluster/cluster.fish run -- fish
  scripts/cluster/test_mode.fish run` on a host with free memory, and read the burst spec first.
  **Closed 2026-12-06:** that command printed "5 passed (6.9m)" and the cluster was paused afterwards, so the
  expected counts held against a real run. Host at the start: 122 MB free, 2.6 GB available, swap 1.2 of 2 GB.
  Still open: the standing-vehicle human-check.
- The health wait passed in 5 to 13 s in five runs while the cluster was well, and reported "console answered:
  yes, its stream: no event in the last probe" after 300 s in one run where the ingest could not start
  (Registry down). That is the wait doing its job; the 300 s limit is shorter than this host's recovery.
- The Task 2 human-check (a standing tram or metro at a stop for a minute on the live feed) was not done.
