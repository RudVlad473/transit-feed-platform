# HSL transit event platform

## Engineering constitution

`/docs/engineering-practices/CONSTITUTION.md` records folder layout, testing, lint/style, security tooling, CI/deploy — the mechanism, never product logic.

- Planning a phase that touches scaffolding, tooling, CI, or deploy config?
  Add `@docs/engineering-practices/CONSTITUTION.md` to that plan's `<context>` block before writing tasks.
- Executing a task that adds/changes a lint rule, test setup, CI step, or
  deploy config? Treat CONSTITUTION.md as a hard constraint the same as this
  file — don't invent a new convention it already answers.
- Before shipping a phase that added or swapped any of the above: run
  `rushmore update`. Don't leave it stale for the next `rushmore audit` to catch.

## GSD planning

`/gsd-plan-phase` runs the plan-checker once and sends its findings to the planner for at most one revision, then accepts the plans and lists what the checker left open. Do not re-run the checker after the revision: the workflow's own cap of 3 rounds is hardcoded in the shipped `plan-phase.md` (step 12) and has no config key, so this line is the project's setting. `workflow.plan_check` in `.planning/config.json` is the only switch, and it turns the checker off entirely.

## Subagent concurrency

Run at most 2 subagents at a time; this machine has limited resources. A wave with more plans runs 2 at a time, starting the next plan as one finishes. This overrides the workflow's default fan-out when `parallelization` is true.

## Engineering preferences

A reviewer reads `ENGINEERING_PREFERENCES.md` and the preset it names (`/home/andre/dev/custom-ai-skills/docs/reference/engineering-preferences/ENGINEERING_PREFERENCES.md`) before judging a diff; those rules have no runnable check.
