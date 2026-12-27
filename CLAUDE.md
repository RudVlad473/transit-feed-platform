# HSL transit event platform

## Engineering constitution

`/docs/engineering-practices/CONSTITUTION.md` records folder layout, testing, lint/style, security tooling, CI/deploy — the mechanism, never product logic.

A rule that a lint or check enforces mechanically does not go in the Constitution: the tool's config is its definition (user decision 2026-12-02).

- Planning a phase that touches scaffolding, tooling, CI, or deploy config?
  Add `@docs/engineering-practices/CONSTITUTION.md` to that plan's `<context>` block before writing tasks.
- Executing a task that adds/changes a lint rule, test setup, CI step, or
  deploy config? Treat CONSTITUTION.md as a hard constraint the same as this
  file — don't invent a new convention it already answers.
- Before shipping a phase that added or swapped any of the above: run
  `rushmore update`. Don't leave it stale for the next `rushmore audit` to catch.

## Where a new file goes

Before adding a file under a folder that holds a `router.md` (`scripts/`, `deploy/`, `shared/`, `docs/`), place it by that file.

## Nonprod cluster

The cluster `hsl` runs on netcup-hsl (SSH alias), always on and capped at 8 GiB. It starts in test mode, with the ingest reading the test broker; the flag `live-feed` in Flipt switches the ingest to HSL's broker while it runs, and `mise run nonprod:run` refuses while the flag is on or cannot be read. The `nonprod:` mise tasks run `scripts/cluster/cluster.fish`. `mise run nonprod:deploy` deploys the working tree's servers, uncommitted work included; nonprod's page on Vercel follows only `mise run nonprod:deploy-page`, which puts the last commit's page there. Run anything that needs the cluster as `mise run nonprod:run -- <command>`: it opens the tunnel, checks the clock, waits until healthy and gives the command the test broker at 127.0.0.1:18883. For UAT, `mise run nonprod:open` holds the tunnel: the server's API is at http://127.0.0.1:18473, and `pnpm --dir services/console-client run preview` serves the working tree's page at http://127.0.0.1:18474, until `mise run nonprod:close`.

When `deploy` or `run` refuses (a local port held, the server unreachable, the clock off, unhealthy, the lock held), do what its message says, then rerun it.

## Prod cluster

`hsl-prod` on the same server is live on HSL's feed. Every push to `main` that passes `gate` releases to it, documentation included, so never push without the user's word. `docs/engineering-practices/PROD.md` says how to look at it and roll it back.

## GSD planning

`/gsd-plan-phase` runs the plan-checker once and sends its findings to the planner for at most one revision, then accepts the plans and lists what the checker left open. Do not re-run the checker after the revision: the workflow's own cap of 3 rounds is hardcoded in the shipped `plan-phase.md` (step 12) and has no config key, so this line is the project's setting. `workflow.plan_check` in `.planning/config.json` is the only switch, and it turns the checker off entirely.

A plan gives each measurement a stop rule: one run, and a result it cannot settle is recorded as not verified.

A phase's closing work is three plans, not one: the full test run with the look, the reviews, then CI and records.

## Judging what the page looks like or how it performs

Use a visible browser window, never a headless one: headless understates the lag, so the result and what the user sees come apart (user instruction 2026-12-07). A window inside WSL is still not the user's own browser; say so with the result. The page is judged against the tunnel (`mise run nonprod:open`), served as "Nonprod cluster" says.

## Long runs

Run a command whose output is worth keeping as `mise run dev:log-command <log-name> -- <command>`, not with a hand-written redirect and `echo $?`.

## Subagent concurrency

Run at most 2 subagents at a time; this machine has limited resources. A wave with more plans runs 2 at a time, starting the next plan as one finishes. This overrides the workflow's default fan-out when `parallelization` is true.

The orchestrator checks the longest tool calls of an executor that has run for 90 minutes.

## Test tasks

- An expected value is a literal or a spec value, never read from the fixture or the harness (`X-02` in `docs/engineering-practices/ENGINEERING_PREFERENCES.md`).
- Before grouping the cases of a test file (`describe`, `@Nested`, a `Test…` class), pick the principle by `X-06` in `docs/engineering-practices/ENGINEERING_PREFERENCES.md`.
- Before adding a fixture, creation helper or container setup to a test file, search every service's test folders for one that does the same job, and apply `X-07` in `docs/engineering-practices/ENGINEERING_PREFERENCES.md`.
- Mutate only functions whose lines the phase changed; with none, report rule 4 as not applicable. A review brief quotes this section word for word.
- The phase verification step runs `/review-tests` at Full depth (`--depth full`, which runs a mutation tool on a disposable copy; Light never gives rule 4 a real verdict) over every test file the phase added, and its FAIL findings are fixed or accepted by the user before the phase closes.

## Which tests to run when

| When | Run |
| --- | --- |
| While editing a test | only that file or class |
| Before a task's commit | the touched service's suite and `mise run gate:fast` |
| Closing a plan | browser specs only if the console client, console server or deploy changed, and only the matching project or spec file |
| Closing a phase | everything once; after a fix, rerun only what failed or what the fix touched |

When the checks take too long here, push a branch other than `main` to GitHub and watch `gate` there, which is faster and free (user instruction 2026-12-25). The repository is public, so scan the unpushed commits for secrets first.

## Engineering preferences

A reviewer reads `docs/engineering-practices/ENGINEERING_PREFERENCES.md` and the preset it names (`/home/andre/dev/custom-ai-skills/docs/reference/engineering-preferences/ENGINEERING_PREFERENCES.md`) before judging a diff; those rules have no runnable check.

The phase verification step also runs `/rushmore review` over the phase's diff (the commits of its plans), next to `/review-tests`. The review looks for the preset under `docs/reference/engineering-preferences/` of this project, which this project does not carry, so the run is given the preset path above as well. Its BLOCKER and ERROR findings are fixed or accepted by the user before the phase closes; its WARNING findings are listed in the SUMMARY of the plan that caused them.

## Review

Apply `rushmore` Mode: Review to every diff; apply `review-tests` only when the diff touches test files; apply `review-comments` (diff scope, against the commit the change is measured from) only when it touches comments. The phase verification step runs `/review-comments` over the phase's diff too, and each verdict other than `keep` is applied or accepted by the user before the phase closes.

These skills reach GSD's code reviewer through `agent_skills` and `agent_skills_security` in `.planning/config.json`. After a change to either, `gsd-tools query agent-skills gsd-code-reviewer` must print all three, else nothing is injected.
