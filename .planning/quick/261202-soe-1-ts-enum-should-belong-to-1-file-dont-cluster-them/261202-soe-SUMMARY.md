---
phase: 261202-soe
plan: 01
subsystem: console-client
tags: [eslint, typescript, refactor, conventions]
status: complete
requires: ["261202-sob", "261202-sod"]
provides:
  - one file per map constant object under pages/live-vehicles/config
  - a lint check on a second `as const` object in a console source file
  - preference X-05 one-as-const-object-per-file
affects: [console-client, engineering-practices]
key-files:
  created:
    - services/console-client/src/pages/live-vehicles/config/view.ts
    - services/console-client/src/pages/live-vehicles/config/buildings.ts
    - services/console-client/src/pages/live-vehicles/config/lighting.ts
    - services/console-client/src/pages/live-vehicles/config/ground.ts
    - services/console-client/src/pages/live-vehicles/config/basemap.ts
    - services/console-client/src/pages/live-vehicles/config/trail-style.ts
  modified:
    - services/console-client/eslint.config.mjs
    - docs/engineering-practices/ENGINEERING_PREFERENCES.md
    - docs/engineering-practices/CONSTITUTION.md
    - docs/rushmore/entity-router-polyglot.md
decisions:
  - "No barrel for the config segment: readers import each object's file."
metrics:
  duration: 6 min
  completed: 2026-12-02
actuals:
  tasks: 2
  commits: 2
commits: 2
plan_head_before: e74e1612a9e1a7641acdffa46150a0db7dd1320b
plan_head_after: b12f6ae5a75fe792a3a3b25d9b34f79f0115cee8
---

# Phase 261202-soe Plan 01: One `as const` object per file Summary

The six objects of `config/map.ts` now sit one per file with unchanged content, `map.ts` is deleted, and ESLint fails a console source file that declares a second `as const` object (preference X-05).

## Commits

| Task | Commit    | What |
| ---- | --------- | ---- |
| 1    | `8341f83` | six files, `map.ts` deleted, 8 readers and 8 written mentions repointed (20 files) |
| 2    | `b12f6ae` | lint rule, X-05, X-04 wording, Constitution Sections 1 and 3, entity router (4 files) |

## Readers repointed

Listed by search before the edit; exactly the plan's 8, none beyond it. All under `pages/live-vehicles`:

- `lib/trail-colour.ts`, `lib/create-trails-layer.ts`, `ui/vehicle-legend.tsx`: `TRAIL_STYLE`
- `lib/create-buildings-layer.ts`: `BUILDINGS`
- `lib/create-ground-layer.ts`: `GROUND`, `VIEW`
- `lib/lighting-effects.ts`: `LIGHTING`, `VIEW`
- `api/use-basemap-style.ts`: `BASEMAP`
- `ui/vehicle-map.tsx`: `VIEW`

Written mentions: `PERFORMANCE.md` (3), `LESSONS_LEARNED.md` (1), ADR 0010 (1), the two 2026-11-30 todos (3). The plan's search for the old name now returns 0.

## How the moved objects were checked as unchanged

Against `map.ts` at 909174b (the file was still identical to that commit before the split):

- The plan's comparison, all whitespace removed on both sides: `cmp` exit 0.
- A stricter one, only empty lines removed, in the order view, buildings, lighting, ground, basemap, trail-style: both sides have SHA-256 `139a12219ca3ff870d1220aaeb961cca38c9a608c497b7e7e0f0fec456a2e8ab`.

## The lint rule seen red

The six-object module of 909174b piped into ESLint as `config/view.ts` (exit 1, 5 reports at lines 18, 70, 89, 101 and 106):

```text
18:1  error  This file already declares an `as const` object: move this one into its own kebab-case file named for it (X-05)  no-restricted-syntax
```

Other probes through the same project config:

- two enum-shaped objects with derived types, one exported and one not: 1 report;
- one object with nested casts, its derived type and an `as const` array: no report;
- the old module under a test file's name: no report.

`run lint` over the tree exits 0 with no disable comment added. A search of `src` and `tests/browser` finds `as const` in 8 files, once each.

## Gates

- After Task 1: tests (158 passed, 13 files), build (exit 0, with Vite's existing large-chunk notice), Steiger, lint and format all clean.
- After Task 2: lint and format clean. Tests, build and Steiger were not repeated, since Task 2 changes only the ESLint config and documents.
- No test was added: Task 1 is a move.

## No barrel

No `index.ts` was added to the `config` segment. Feature-Sliced Design asks for a public API at the slice root (`pages/live-vehicles/index.ts`, which exports only the page), not for one per segment inside a slice; readers inside the slice import each file directly, and Steiger passes with `--fail-on-warnings`.

## What the lint check does not see

- an object without `as const`;
- an `as const` array;
- an `as const` object that holds a function;
- a re-export that gathers objects;
- test files, and `tests/browser`, which has its own config;
- whether the file's name matches the object's.

## Not done or not verified

- The running app was not exercised: no browser or cluster run and no frame-time measurement. `GROUND` and `LIGHTING` are held by the content comparison and the type check only.
- `rushmore update` was not run: the Constitution and router rows were edited by hand.
- The full gate script (`scripts/checks/gate.fish`) was not run; the console's own scripts were.
- The React lint rules of the later task were not touched.

## Deviations from Plan

None - plan executed as written. The extra stricter content comparison and the three extra lint probes are additional checks only.

Commits went to `main` under `git.allow_default_branch_commits: true` in `.planning/config.json`, read directly from the file.

## Known Stubs

None.

## Self-Check: PASSED

- The six files exist in `config/`, and `map.ts` and `index.ts` do not.
- `8341f83` and `b12f6ae` are on `main`, and `git rev-list --count` from the base gives 2.
