# Scripts audit, "run" half: what was carried out

2026-12-20. From `f36b4dd`: 28 files, 133 lines added, 579 deleted (`git diff --shortstat`); without `docs/`,
122 added, 567 deleted, net **-445**, of which 69 are the scenario JSON. The audit estimated about -500 for
the rows attempted. Nothing was pushed, and nothing on prod was written.

Line figures below are `git diff --numstat` without `docs/`.

| # | Commit | Net lines | Status |
| --- | --- | --- | --- |
| 2 | `c1db0af` | -101 | done |
| 4 | `fce11ae` | -69 | done |
| 5 | `a65c49e` | -129 | done |
| 7 | `f76bceb`, `7937812` | -95 | done |
| 6 | `4c4e7b6` | -20 | done in part: no `ssh_config` |
| 11 | `7a0d709` | -31 | done |
| 8 | none | 0 | **dropped** |

## #2 `feed:sample` runs `mosquitto_sub`

- Verified on the public feed: vp only; arr and dep together; 4,626 and 19,058 messages captured to a file and
  read by `duckdb`; no topic (refused); `-W` ending it (exit 27).
- Differences: each line now carries the arrival time, which PQ-12 needs. No per-type limit, `--fields` or
  count summary. A run ended by `-W` exits 27, so mise prints "task failed".
- Needs the local image `mosquitto:dev` (`mise run image:build mosquitto`), which avoids a second digest pin.

## #4 scenario JSON

Searched the tracked files outside `.planning/` for its name and folder: only a browser spec's title matched.

## #5 readings

- Ran `status`, `metric` (a match, no match, a bad query), `stream` (live, and against a closed port: status 1),
  and the usage errors.
- `status` no longer compares with the last reading. A pod being deleted reads `Running`, with its
  `DELETED` column filled.

## #7 small cleanups

- Removed `ensure_tools` and `require_tools`, the stage duration table and the second health probe; one
  `apply_stage` and one `hold_cluster_lock`.
- Verified by real deploys, `run` (status 7 passed through), a held lock, the usage errors and `run-upkeep`
  (2026-12-14 completed; a future date refused).
- Behaviour change: `fish scripts/cluster/cluster.fish ...` from a shell without mise's tools now stops at
  "yq not found" instead of restarting itself under mise. The `mise run` tasks are unaffected, and `gate.fish`
  now calls it through `mise exec`. A missing `docker` or `uv` is found at first use, not in a preflight.
- `7937812` fixes a space this change dropped from the "deployed in" line.
- **Not verified:** `prod.fish bootstrap` changed (lock, stages, preflight) and was not run. It was run only
  with every outward step stubbed. `gate.fish --browser` was not run.

## #6 tunnel and flag page forward

- **No `ssh -F` file.** The ports stay in `project.toml` as `-L`, and `ControlPath` is computed, so the file
  would have held the four `-o` options and an `Include`: a file added, no line saved.
- The port preflight loop is gone; `ExitOnForwardFailure` already refuses. The message that named the Docker
  container holding a port is gone with it.
- The Flipt forward is the user unit `hsl-flag-forward`.
- Verified: open, open again, forward killed then reopened, two closes, a taken tunnel port and a taken flag
  port (both refused), a forward that cannot start (journal printed), a killed SSH master.
- Not tried: a dropped network, WSL sleep or restart.

## #11 bucket hook

- The hook is in `deploy/base/seaweedfs/deployment.yaml`; `create_history_bucket` and its stage are gone.
- `kustomize build` of all six prod stages is byte-identical before and after.
- Nonprod deployed (the hook passed on the existing bucket). The create path was run against an empty
  SeaweedFS in a local container, twice: created, then found. Not run on an empty nonprod cluster.

## #8 schema registration by the Job: dropped

The Job can only be applied by Skaffold, together with the services that need its subjects, and both Python
services exit at start when a subject is missing.

- With the registry emptied, the first deploy passed only because the Job won the race (no restarts), and a
  second deploy over the existing Job passed (the script deleted it first).
- With the Job delayed 45 s and the registry emptied again, `hfp-feed-ingest` exited with `Subject
  'hfp.vehicle-position.v1-value' not found`, Skaffold failed the deploy at once, and `skaffold run` returned
  an error. A fresh or rebooted cluster can hit this.
- Also, a schema the registry refuses would fail after the services had rolled out, not before.
- Ways round it, none taken: `statusCheck.tolerateFailuresUntilDeadline` (every broken deploy then waits
  600 s), an init container that waits for the subjects (more code), or two Skaffold runs.

The files are back at their earlier state.

## Final checks

- `mise run nonprod:deploy` and `mise run nonprod:run -- true` passed after the last change; then
  `run-upkeep`, `open`, `status`, `metric`, `stream` and `close`.
- `uv run pytest scripts/feed/tests`: 29 passed. The pre-commit fast gate passed on each commit.
- Not run: `gate:full` and the browser specs (no console client or server change).
- `live-feed` is off. Both `live-feed` timers are still listed for 2026-12-21; nothing they call was changed
  (`/root/05.3-flag/set-live-feed.sh` uses Flipt's API through `docker exec` on the server).

## What the tests left on nonprod

- The registry's subjects were soft-deleted twice and registered again: version numbers went from 1 to 3,
  schema ids (1, 2, 3) and compatibility modes are as before.
- The ingest, processor and console server Deployments were deleted and recreated three times; SeaweedFS was
  replaced once by #11.
- One Job `history-upkeep-rerun-2026-12-14-...` (removed by its TTL in 7 days). Its log shows an Iceberg
  `CommitFailedException` that was retried (the branch moved under it, presumably the processor writing); the
  Job completed.
