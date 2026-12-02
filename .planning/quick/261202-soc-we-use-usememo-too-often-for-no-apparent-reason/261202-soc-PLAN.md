---
phase: 261202-soc
plan: 01
type: execute
wave: 6
depends_on: ["261202-sob", "261202-soe"]
files_modified:
  - services/console-client/src/pages/live-vehicles/lib/create-deck-metrics-props.ts
  - services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx
files_deleted:
  - services/console-client/src/pages/live-vehicles/api/use-deck-metrics.ts
autonomous: true
requirements: []

must_haves:
  truths:
    - "The console calls useMemo once, around the DeckGL element, and holds no other memoization."
    - "The comment on that call says what breaks without it, and that no test holds the claim."
    - "The DeckGL element is rebuilt only when the basemap changes, as before."
    - "With ?debug=1 deck.gl's metrics line still shows; without the flag deck.gl is given no metrics prop."
    - "No claim about frame time is made."
  artifacts:
    - path: "services/console-client/src/pages/live-vehicles/lib/create-deck-metrics-props.ts"
      provides: "the DeckGL props of the debug metrics readout"
      exports: ["createDeckMetricsProps"]
    - path: "services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx"
      provides: "the metrics line state and the one memoized DeckGL element"
  key_links:
    - from: "services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx"
      to: "services/console-client/src/pages/live-vehicles/lib/create-deck-metrics-props.ts"
      via: "createDeckMetricsProps(setMetricsLine) spread onto DeckGL inside the memo callback"
---

<objective>
Remove the one `useMemo` that has no job of its own, and make the reason for the other one visible where it is.

Purpose: the user said `useMemo` is used too often for no apparent reason.

Output: one new file, one deleted hook, `vehicle-map.tsx` with one `useMemo`.

Population, counted at 909174b over the 51 files of `git ls-files '*.ts' '*.tsx' '*.js' '*.jsx' '*.mjs'` with `rg '\b(useMemo|useCallback)\b|\bmemo\('`: 2 calls, both `useMemo`, both in `ui/vehicle-map.tsx`. No `useCallback`, no `React.memo`.

React Compiler is not in the build: `vite.config.ts` runs only `react()` and `tailwindcss()`, `package.json` has neither `babel-plugin-react-compiler` nor `@rolldown/plugin-babel` (the lockfile names them only as optional peers of `@vitejs/plugin-react`), and no file carries a `"use memo"` directive. `eslint-plugin-react-hooks` only lints. So a manual memo is the only memo there is.

Criterion (React docs through context7, `/reactjs/react.dev`, `useMemo` page; current docs, no version 19 index): a memo is worth it for a noticeably slow calculation, a value passed to a `memo` component, or a value another Hook depends on. A JSX node may itself be memoized so the child is not re-rendered. An object can often be moved elsewhere in place of a memo. If a re-render causes a visible problem, that is a bug to fix rather than to memoize around.

Verdicts, per site (line at 909174b, then where 261202-sob puts it):

| Site | Cached | Verdict | Reason |
|---|---|---|---|
| 1. line 249, `api/use-deck-metrics.ts` | the metrics props, an object of zero or two props | REMOVE | not slow, not passed to a `memo` component. Its only job is to be a stable dependency of site 2. Built inside site 2's callback it needs no identity of its own |
| 2. line 268, `ui/vehicle-map.tsx` | the DeckGL element | KEEP | without it each re-render of the map writes an empty layer list over the frame loop's layers |

Evidence for keeping site 2, read in the installed sources, not observed in a browser:
- `@deck.gl/react` 9.4.2 `src/deckgl.ts`: `deckProps` is recomputed for every new `props` object and calls `deck.setProps` with `layers`. The element passes the empty list.
- `@deck.gl/core` `src/lib/layer-manager.ts` takes that list as the next layers and applies it on the next animation frame, unless the frame loop has handed over its own first. What the user would see depends on that order and was not tried.
- The map re-renders for each published snapshot, each slider step, and under the debug flag for each metrics and frame line. Today the element is rebuilt once, when the basemap arrives.
- `PERFORMANCE.md`, "Decisions in force", 2026-11-30: DeckGL is built once per style, "not meant to be undone". Its real-GPU number (about 70 frames over 33 ms before, then 0, 13 and 6; headed, GTX 1660 Ti) measured that change as a whole, the playhead leaving React state included. The memo alone was never measured, so it is kept on the source reading and not on a speed claim.

Why removing site 1 needs no measurement: DeckGL gets a new element at the same moments as before, and no per-frame code changes. The one difference is that the rebuild on basemap arrival hands deck.gl a new metrics callback and a new device settings object; `deck.ts` reads `debugGPUTime` only when it creates the device.

Review finding IN-16 of phase 01 is about a third memo, around the layers, keyed on `currentTime`. Commit `713938e` removed it after that review. Nothing to change for it.

Not chosen:
- A `memo` component for the DeckGL element (the docs' usual form): it renames the memo, adds a file and still relies on it.
- React Compiler: new dev dependencies, a build change and a real-GPU measurement.
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@CLAUDE.md
@docs/engineering-practices/CONSTITUTION.md
@docs/engineering-practices/ENGINEERING_PREFERENCES.md
@services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx
@services/console-client/src/pages/live-vehicles/api/use-deck-metrics.ts

If `services/console-client/node_modules` is absent in this checkout, run `pnpm --dir services/console-client install --frozen-lockfile` first.
</context>

<tasks>

<task type="auto">
  <name>Task 1: Build the metrics props inside the DeckGL memo, drop the second memo and its hook, and state why the first stays</name>
  <files>services/console-client/src/pages/live-vehicles/lib/create-deck-metrics-props.ts, services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx, services/console-client/src/pages/live-vehicles/api/use-deck-metrics.ts</files>
  <precondition>261202-sob and 261202-soe have landed: `api/use-deck-metrics.ts` and `config/view.ts` exist in the page slice, and `config/map.ts` does not.</precondition>
  <read_first>services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx, services/console-client/src/pages/live-vehicles/api/use-deck-metrics.ts, services/console-client/src/pages/live-vehicles/lib/debug-flag.ts, services/console-client/node_modules/@deck.gl/react/src/deckgl.ts (the `deckProps` memo)</read_first>
  <action>
<!-- planner-discipline-allow: use-deck-metrics -->
<!-- planner-discipline-allow: useDeckMetrics -->
<!-- planner-discipline-allow: metricsProps -->
This implements the two verdicts of the objective. It is a move with no behaviour change.

1. New `lib/create-deck-metrics-props.ts`: one exported arrow function `createDeckMetricsProps`, taking `showLine` (receives the formatted string, returns nothing). It returns what the memo callback in `api/use-deck-metrics.ts` returns today, with `showLine` in the place of the state setter: under `DEBUG_REQUESTED`, `_onMetrics` (format with `formatMetrics`, write the line with `console.info`, pass it to `showLine`) and `deviceProps` with `debugGPUTime` true; otherwise an empty object. Import the flag from `./debug-flag` and `formatMetrics` with the `MetricsSample` type from `./format-metrics`. Carry over today's comment about the debug flag as the doc comment. Leave the return type inferred, as today.

2. `ui/vehicle-map.tsx`: where the metrics hook is called, declare the state `metricsLine` and `setMetricsLine` with `useState` starting as the empty string. Spread `createDeckMetricsProps(setMetricsLine)` onto DeckGL where the hook's props are spread now. The dependency list of the DeckGL memo becomes `basemap` alone; the setter is stable and the exhaustive-deps rule knows it. Add no other memoization and no wrapper around the setter. The Map element, the other DeckGL props and the debug readout stay as they are.

3. Replace the comment above the DeckGL memo with one block comment that says, in this order: only a new basemap rebuilds the element; for each new element `@deck.gl/react 9.4.2` calls `deck.setProps` with the `layers` prop, which is empty here, over the layers the frame loop handed to the same deck, so a snapshot, a slider move or a debug line must not reach DeckGL; this was read in its `src/deckgl.ts` and no test holds it (EP-04: a claim about a tool that no test re-checks is marked as prose only). Keep the package name and version together on one line.

4. Delete `api/use-deck-metrics.ts`. Run Prettier with `--write` on the two files that remain.

No test is added. The factory only hands on what `formatMetrics` (tested) returns, and rendering the map needs a stand-in for DeckGL, which EP-01 forbids.
  </action>
  <verify>
    <automated>pnpm --dir services/console-client run test && pnpm --dir services/console-client run build && pnpm --dir services/console-client exec steiger ./src --fail-on-warnings && pnpm --dir services/console-client run lint && pnpm --dir services/console-client run format:check</automated>
    <automated>bash -c 'f() { rg --no-filename -v "^\s*(//|/\*|\*)" services/console-client/src | rg -o "$1" | wc -l; }; test "$(f "\b(useMemo|useCallback|memo)\(")" -eq 1 && test "$(f "\buseMemo\(")" -eq 1 && test "$(f "useDeckMetrics|metricsProps|use-deck-metrics")" -eq 0 && test "$(f createDeckMetricsProps)" -ge 3'</automated>
  </verify>
  <acceptance_criteria>
    Counts are over `services/console-client/src` without comment lines, as the second verify command takes them; baselines were measured at 909174b.
    - Calls of `useMemo`, `useCallback` and `memo` together [HEAD=2 EXPECT==1]; the one left is a `useMemo`, and `rg -l 'useMemo\(' services/console-client/src` names only `ui/vehicle-map.tsx`.
    - Mentions of the old hook, its file or its props variable [HEAD=3 EXPECT==0].
    - Mentions of `createDeckMetricsProps` [HEAD=0 EXPECT>=3] (declaration, import, call).
    - `rg -c '\[basemap\]' services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx` [HEAD=0 EXPECT==1] (no output counts as 0)
    - `rg -c '@deck\.gl/react 9\.4\.2' services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx` [HEAD=0 EXPECT==1]
    - `wc -l < services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx` [HEAD=345 EXPECT<=100] (261202-sob's limit still holds)
    - Both verify commands exit 0, with no disable comment added.
  </acceptance_criteria>
  <done>One `useMemo` is left, its comment names the failure it prevents, the metrics props are built inside it by a plain function, the old hook is gone, and tests, build, Steiger, lint and format pass.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| page address to browser code | `?debug=1` turns on the readout; read once, parsed by the unchanged `isDebugRequested` |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-261202-soc-01 | Information disclosure | metrics line in the console and on the page | low | accept | frame timings of the viewer's own tab, as today, only under the flag |
| T-261202-soc-SC | Tampering | package installs | high | mitigate | no package is added; only a frozen-lockfile install if the checkout has none |
</threat_model>

<verification>
- Held by the commands: the types of the spread props, the memo's dependency list (exhaustive-deps as an error; the planner linted this shape from stdin with exit 0), and the counts.
- Held by no committed test: that the metrics line still shows, and that a re-render does not reach DeckGL. `tests/browser/debug-readout.spec.ts` asserts only the `frame p95` line, and `frame-baseline.mjs` prints `no readout` for a missing metrics line without failing.
- After the batch is merged, together with 261202-sob's post-merge steps (cluster up, nothing else running): open `http://127.0.0.1:18473/?debug=1` and see a line starting `fps` above the frame line; in sob's `frame-baseline.mjs` runs on the merged build the readout starts with `fps`, not `no readout`; run `pnpm --dir tests/browser exec playwright test`.
- No frame-time measurement of its own, for the reason in the objective.
</verification>

<success_criteria>
- `useMemo` calls: 2 before, 1 after, none replaced by another kind of memoization.
- The kept call explains itself in the code.
- All console checks pass; no new dependency.
</success_criteria>

<output>
Create `.planning/quick/261202-soc-we-use-usememo-too-often-for-no-apparent-reason/261202-soc-SUMMARY.md` when done. It records:

- The two sites, their verdicts and reasons, and the count before and after.
- IN-16: the memo it names was removed by `713938e`; its row in the disposition file is left unedited.
- Open for the user, not decided: the kept memo is relied on for correctness and not only for speed, which React's docs advise against. Choices: keep it as it is; or change how layers reach deck.gl so that a re-render is harmless, which needs its own design and a real-GPU measurement.
- Not memos and not touched: the `useState` calls that create the playhead and the frame window once.
- Whether the post-merge checks were run. If not, say that the metrics line was not seen working.
</output>
