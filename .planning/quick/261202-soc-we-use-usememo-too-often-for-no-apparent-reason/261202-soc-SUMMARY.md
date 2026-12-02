---
phase: 261202-soc
plan: 01
subsystem: console-client
tags: [react, memoization, deck.gl]
requires: ["261202-sob", "261202-soe"]
provides:
  - "createDeckMetricsProps, a plain function for DeckGL's debug metrics props"
affects: [services/console-client/src/pages/live-vehicles]
tech-stack:
  added: []
  patterns: []
key-files:
  created:
    - services/console-client/src/pages/live-vehicles/lib/create-deck-metrics-props.ts
  modified:
    - services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx
  deleted:
    - services/console-client/src/pages/live-vehicles/api/use-deck-metrics.ts
key-decisions:
  - "Keep only the useMemo around the DeckGL element; build the metrics props inside its callback."
completed: 2026-12-02
status: complete
actuals:
  tokens: 1209
  tasks: 1
  commits: 1
commits: 1
plan_head_before: 5a7975e3899ab925c3d0ca0bb07307bb6867803b
plan_head_after: 67ef9a1e97776957aeacc4f3b011919d55a4cdac
---

# Quick task 261202-soc: useMemo used for no apparent reason

The console now calls `useMemo` once, around the DeckGL element, with a comment that says what a rebuild would do; the second memo and its hook are gone.

## Sites and verdicts

Before: 2 calls, both `useMemo`. After: 1. No `useCallback` or `memo` before or after.

| Site | Cached | Verdict | Reason |
|---|---|---|---|
| `api/use-deck-metrics.ts` | the metrics props | removed | not slow, not passed to a `memo` component; its only job was to be a stable dependency of the other memo |
| `ui/vehicle-map.tsx` | the DeckGL element | kept | by the source of `@deck.gl/react` 9.4.2, each new element calls `deck.setProps` with the empty `layers` prop |

The reason for keeping the second one comes from reading `src/deckgl.ts`. No test holds it, and it was not observed in a browser.

## Commit

`67ef9a1` refactor(261202-soc): build the deck metrics props inside the one DeckGL memo.

`5a7975e` (a `CLAUDE.md` change, not part of this task) landed on `main` while this task ran, so `plan_head_before` is that commit.

## Checks

- `test` (13 files, 158 tests), `build`, Steiger, `lint` and `format:check` of the console passed, run before the commit on the tree that was committed.
- Acceptance counts over `src` without comment lines: memo calls 1, `useMemo` 1, old hook mentions 0, `createDeckMetricsProps` 3. `[basemap]` 1, the package and version 1, `vehicle-map.tsx` 85 lines. The plan's second verify command was run as separate pipelines with the same patterns, not as the one `bash -c` line.
- No test added. `core.hooksPath` is unset in this checkout, so no pre-commit hook ran, and the gate script was not run.

## One-off headless browser check

Setup: a throwaway script served the freshly built `dist/` with the CSP header of the running console, and a synthetic stream of 15 vehicles moving east. Headless Chromium with SwiftShader (software WebGL), basemap from the real tile host. The script and screenshots were trashed afterwards. The cluster's own stream was not used: its backlog was empty when read.

Seen:

- `?debug=1`, trail 180 s: basemap, 15 coloured trails, a line starting `fps` above the `frame p95` line.
- Slider to 10 s: the 15 trails stayed, shortened. Back to 180 s: full length again.
- `fps` console lines went 5, 6, 8 across the three readings, and the on-page figures changed, so the line kept updating after the basemap arrived and after the slider moves.
- Without the flag: trails drawn, no readout on the page, 0 `fps` console lines.
- No page error. The console held luma.gl uniform reflection debug messages and a MapLibre "wood-pattern" image warning.

Not seen:

- Whether the kept memo is needed. The frame loop hands over its layers on every animation frame, so a screenshot seconds after a re-render would look the same even if an empty list had been written in between. No control build without the memo was run. A one-frame blank would not show in this check.
- Whether the DeckGL element is rebuilt only on a basemap change; that rests on the dependency list `[basemap]`.
- Anything on a real GPU, with the live feed, or in the deployed cluster. No frame-time or smoothness claim is made; the readout's figures under software rendering were not used.

## Post-merge checks

Not run: the cluster was not rebuilt or redeployed, `frame-baseline.mjs` was not run, and `pnpm --dir tests/browser exec playwright test` was not run. The metrics line was seen only in the one-off check above.

## Other notes

- IN-16: the memo it names was removed by `713938e`; its row in `01-REVIEW-DISPOSITION.md` is left unedited.
- Not memos and not touched: the `useState` calls that create the playhead and the frame window once.

## Open for the user, not decided

The kept memo is relied on for correctness and not only for speed, which React's docs advise against. Choices:

1. Keep it as it is.
2. Change how layers reach deck.gl so that a re-render is harmless. This needs its own design and a real-GPU measurement.

## Deviations from Plan

None in the code. The headless check was asked for by the task brief, beyond the plan.

## Known Stubs

None.

## Self-Check: PASSED

- `lib/create-deck-metrics-props.ts` exists in `67ef9a1`; `api/use-deck-metrics.ts` is deleted by it (the plan's intended deletion).
- `67ef9a1` is HEAD of `main` at the time of writing.
