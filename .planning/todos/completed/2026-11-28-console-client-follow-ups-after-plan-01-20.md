---
created: 2026-11-28T22:00:00.000Z
title: Console client follow-ups after plan 01-20 (drop timing table, zustand store, es-toolkit null checks, lint and format)
area: tooling
severity: structural
files:
  - services/console-client/src/stream/vehicleStore.ts
  - services/console-client/src/stream/useVehicleStream.ts
  - services/console-client/package.json
  - docs/engineering-practices/CONSTITUTION.md
---

## Problem

One place that tracks four changes the user asked for on 2026-11-28, all to be executed after the plan 01-20
executor finishes (it is editing `vehicleStore.ts` and most of `src/`). Each needs a package from outside the
tree, so each goes through the plan 01-01 gate: one human review of the package names before any install.

1. **Zustand for the vehicle store.** `vehicleStore.ts` is a hand-rolled store. Replace its subscribe and
   snapshot plumbing with zustand. Eviction of silent vehicles, trail breaking, the stopped flag and dead
   reckoning are domain logic zustand does not provide: they stay as pure functions. The per-frame motion map is
   read in a render loop and stays outside React state. Baseline to keep green: the 01-20 store tests.
2. **es-toolkit for null and empty checks.** The code compares against `undefined` and `null` by hand. As of
   2026-11-28 a count of `undefined|=== null|== null|isNil` over `services/console-client/src` found hits in 16
   files (8 in `vehicleStore.ts`, 4 in `deadReckoning.ts`), taken while 01-20 was still editing, so recount.
   `es-toolkit` is already a vetted library in the TypeScript preset (`isNil`, and the project lints it through
   a local rule). Replace the hand-written comparisons with its helpers where they read better. Do not widen a
   check: `== null` covers null and undefined, `isNil` does the same, but a check for `undefined` alone must stay
   one.
3. **Lint and format setup.** The TypeScript preset (`custom-ai-skills/docs/reference/language-presets/typescript`)
   was never applied. There is no ESLint, no Prettier, no `lint` or `format` script, and no frontend step in
   `.githooks/pre-commit`; `CONSTITUTION.md:214` records "no frontend linter or formatter is chosen".

4. **DONE 2026-11-28 (table, case counts and re-measure sentence removed from Section 2; `rushmore audit` not yet
   run over it).** **Stop tracking test timings in the Constitution** (user, 2026-11-28: "a useless metric that can be computed
   whenever we need it"). Section 2 of `CONSTITUTION.md` carries a "Wall times" table (Python, Java, Console,
   end-to-end, Browser: one case, one file, whole suite) and a sentence that gives the date and case count of each
   suite run (199 pytest, 27 JUnit, 121 Vitest, 9 Playwright). Delete the table, its explanatory paragraph and
   those figures; keep the commands that run one case, one file or the suite. No package is involved, so this one
   can run as soon as the 01-20 executor returns, before the three plans below. Plans 01-19 and 01-20 told their
   executors to re-measure these figures; no later plan should. Check `rushmore audit` does not read the table.

## Outcome (2026-11-29)

Done: zustand holds the page's snapshot (ee8cff7); the client is laid out in Feature-Sliced Design with
Steiger as a gate step (ed25cdd, 589f1d4) and styled with Tailwind v4 (b1aa53d); the trail and playhead
limits are read from `project.toml` (98f77a3); the preset's ESLint and Prettier are applied and gated
(bbd4a43, 65e6768), with `typescript` aliased to `@typescript/typescript6` because typescript-eslint 8.74.0
refuses TypeScript 7.0. es-toolkit was installed for one `isNil` (574ea40) and removed when the vehicle
table, its only user, was removed at the user's request (703425e). The lint rule that would keep
hand-written null checks from returning was not added.

## Solution (the original plan)

Item 4 is done. Three plans remain, in this order, each with its own package-name review:

1. zustand store (its tests are the safety net; do it first because it rewrites the file the others touch most).
2. es-toolkit null checks (small, mechanical, one `Edit` per site or a codemod; add the lint rule for it in 3).
3. lint and format: adapt the preset to this project, not copy it. The preset is for Next.js with kebab-case
   files; this app is Vite with camelCase files such as `vehicleStore.ts`, so the naming rule and `eslint-config-next`
   need replacing or dropping. Wire the pre-commit hook and CI, run once over the tree and fix or accept each
   finding, update `CONSTITUTION.md` (the lint, style and CI sections) and run `rushmore update`. Include the
   `isNil` rule from step 2 so the hand-written checks cannot return.

Each plan updates the Constitution if it changes scaffolding. The zustand and es-toolkit changes touch
`package.json` and `pnpm-lock.yaml`, which plan 01-20 forbade, so they cannot start until 01-20 is committed.
