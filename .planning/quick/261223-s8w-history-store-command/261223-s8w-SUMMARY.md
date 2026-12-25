---
phase: quick-261223-s8w
plan: 01
subsystem: cluster
tags: [fish, duckdb, seaweedfs, port-forward]
status: complete
requires: ["261223-s8v"]
provides:
  - "mise run nonprod:store -- <command> and mise run prod:store -- <command>"
  - "scripts/cluster/inspect/history.sql, a DuckDB init file that attaches the lake"
key-files:
  created:
    - scripts/cluster/lifecycle/store.fish
    - scripts/cluster/inspect/history.sql
    - .planning/todos/completed/2026-12-23-one-command-to-reach-the-history-store.md
  modified:
    - scripts/cluster/cluster.fish
    - scripts/cluster/prod.fish
    - scripts/cluster/router.md
    - mise.toml
    - docs/engineering-practices/NONPROD.md
    - docs/engineering-practices/PROD.md
    - docs/engineering-practices/CONSTITUTION.md
decisions:
  - "The store command uses the admin's keys, as planned; 261223-s8z's read-only identity cannot list tables"
completed: 2026-12-24
actuals:
  tokens: 3609
  tasks: 2
  commits: 3
commits: 3
plan_head_before: 85b876a96a459239aae3153a469559c18f80ce1f
plan_head_after: 734601638c760dc265b7d69f68f1d9549bd1cc74
---

# Quick 261223-s8w: one command to reach the history store

`mise run nonprod:store -- <command>` and `mise run prod:store -- <command>` run a program with the named cluster's
store addresses and admin keys in its environment, and `history.sql` attaches the tables in DuckDB.

```bash
mise run nonprod:store -- duckdb -init scripts/cluster/inspect/history.sql
```

## Commits

- `0a67a7ab` feat: the nonprod command, `store.fish`, `history.sql`, the task, the router row
- `da9641c9` feat: the prod command, NONPROD.md, PROD.md, Constitution, todo closed
- `73460163` docs: the two comment verdicts applied

Nothing was pushed.

## What was run

On nonprod, all passing:

- the two tables listed; `CREATE SCHEMA IF NOT EXISTS lake.history` refused with "read-only mode"
- `aws s3 ls s3://history/` printed `PRE history/`
- a command's exit 7 passed on; usage errors exit 2
- status 1 and the command not run with no kubeconfig context, and with a stand-in `kubectl` for a forward that ends at
  once and for a Secret without the keys
- one forward, with no `AWS_` variable in its environment and no key in any process's arguments
- Ctrl-C to the process group keeps the store reachable, and a closed terminal leaves no forward
- positions of 2026-12-23 UTC, the last whole day, by `feed_source`: `test` 144,051, ingest times 14:31:46 to 20:26:14
- PROD.md's example query as written returned 0 rows (nonprod held nothing in that hour); with the hours moved to
  15:00 to 20:00 it returned `bus 43`, which matches the hourly counts of that day

On prod:

- the two tables listed through `history.sql`
- the side-by-side check: both forwards open, each to its own context. No data was read by it
- `prod.fish bootstrap` with the lock held was refused locally, before its first step

`gate:fast` passed, and again at each commit's hook. `gate:full` and browser specs were not run, as the plan says.

Not tried: Spark or a large `aws s3 cp` through the forward, a store pod replaced during a command, TERM, a signal
during the setup, SIGKILL.

No key was printed. No test was written, as the plan says. The probes in `build/s8w-probe/` are deleted.

## Deviations from the plan

- **More verification.** The planner's two probes start `cluster.fish` directly, so a third ran the documented
  `mise run` line with DuckDB in a terminal: Ctrl-C on a running query, then a lake read, then a closed terminal. Each
  protection was also removed once: without `setsid` both Ctrl-C probes failed, and without the HUP handler the
  closed-terminal probe left a forward behind (killed afterwards). The third probe first failed on its own assertion (it
  expected an "Interrupt" message that DuckDB does not print).
- **[Rule 2] A forward that does not start now shows kubectl's own output** on stderr before the message.
- **PROD.md says "copying the needed columns of one whole day"**, not "a read of one whole day": the logged run of
  2026-12-22 (`build/06-measure/prod-day-load.sql`) copied only the columns it needed. The starting figure 635,592,704
  is left out: it is only in a gitignored log, and the cited C-046 does not hold it.

## Reviews

Both were done by me, the author; no independent reviewer ran.

**review-comments** (diff against `85b876a9`): the script has no parser for Fish, SQL or TOML and enumerated 0 units, so
the added comments were graded by hand against the rubric. Two were not `keep`, both applied in `73460163`: a planning
file cited in the header of `store.fish`, and a `mise.toml` comment repeating the one above `nonprod:run`.

**rushmore review** (project `ENGINEERING_PREFERENCES.md` and the preset): placement and dependencies match Section 1 and
the router, no findings there. Names in Fish, SQL and TOML were read by hand. No test file was touched, so the test rules
were not judged. Three notes, none changed:

- EP-04: **the read-only attach is held by no test.** `history.sql`, NONPROD.md and threat T-s8w-02 rest on DuckDB 1.5.6
  attaching an `s3://` path read-only by itself. A DuckDB upgrade could change that unseen, and a session on prod could
  then write to history that has no backup. It was checked on nonprod on 2026-12-24.
- EP-10: `seaweedfs-credentials` is now written in both `store.fish` and `history_store.fish`, and the forward's 30 s
  limit sits beside its user, as `run.fish` does.
- Naming: `store.fish` sits beside `history_store.fish` (keys). The plan chose the split.

## Limits worth knowing

- A SIGKILL of the script can leave a forward behind.
- A shell that exports `AWS_SESSION_TOKEN` passes it on to the command; the script does not clear it.

## Known stubs

None.

## For the coordinator

- STATE.md, Pending Todos: the line "[2026-12-23] [cluster] One command to reach the history store, with a committed
  DuckDB attach file" can go.
- While this ran, `.planning/STATE.md`, `.planning/ROADMAP.md`, `.planning/phases/06-history-in-the-ui/.continue-here.md`
  and a new todo (`2026-12-24-enforce-the-naming-rules-in-python-and-scripts.md`) changed in the tree. They are not this
  item's and were left uncommitted, like `BATCH.json`.
- One line in `CLAUDE.md` (the user's file, not changed) under "Nonprod cluster" would show every session the task:
  "Read the archived history with `mise run nonprod:store -- duckdb -init scripts/cluster/inspect/history.sql`
  (`prod:store` for prod's)."

## Self-Check: PASSED

## Review warnings left unfixed (added at the close of phase 6, 2026-12-25)

From phase 6's `06-REVIEW.md`:

- **WR-05 (`EP-10`):** `history_store_forward_limit` sits in `scripts/cluster/lifecycle/store.fish`, beside its user.
- **WR-06 (`EP-08`):** the lint switch of `scripts/cluster/inspect/history.sql` carries no reason, and the file states none since the comment review removed its copy.
