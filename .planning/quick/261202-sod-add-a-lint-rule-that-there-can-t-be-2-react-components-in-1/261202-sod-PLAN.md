---
phase: 261202-sod
plan: 01
type: execute
wave: 2
depends_on: ["261202-sob"]
files_modified:
  - services/console-client/src/pages/live-vehicles/ui/legend-entry.tsx
  - services/console-client/src/pages/live-vehicles/ui/vehicle-legend.tsx
  - services/console-client/eslint.config.mjs
  - docs/engineering-practices/CONSTITUTION.md
autonomous: true
requirements: []

must_haves:
  truths:
    - "ESLint fails a console source file that declares a second React component, whether or not that component is exported."
    - "No console source file holds two React components: the lint run with the rule on reports nothing."
    - "The vehicle legend's markup is the same as before the split."
    - "The Constitution says one component per file, exported or not, and names the lint rule that holds it."
  artifacts:
    - path: "services/console-client/eslint.config.mjs"
      provides: "the installed rule against a second component in a file, as an error over src"
      contains: "react/no-multi-comp"
    - path: "services/console-client/src/pages/live-vehicles/ui/legend-entry.tsx"
      provides: "the legend's one row, moved out of vehicle-legend.tsx"
      exports: ["LegendEntry"]
    - path: "docs/engineering-practices/CONSTITUTION.md"
      provides: "the React component row and the Section 3 sentence on the rule"
      contains: "react/no-multi-comp"
  key_links:
    - from: "services/console-client/src/pages/live-vehicles/ui/vehicle-legend.tsx"
      to: "services/console-client/src/pages/live-vehicles/ui/legend-entry.tsx"
      via: "relative import of LegendEntry inside the page slice, not exported from the slice index"
    - from: "services/console-client/eslint.config.mjs"
      to: "scripts/checks/gate.fish"
      via: "gate step eslint runs the console's lint script, so the rule needs no gate edit"
---

<objective>
Fail the lint when a console source file holds two React components.

Purpose: the user's instruction for this item, including "see if ~/dev/kanban-board-frontend has one".

What kanban has: no such rule. Its `eslint.config.mjs`, `scripts/`, `docs/`, `CLAUDE.md`, `CONVENTIONS.md` and `CONSTITUTION.md` do not mention one, its only local rule is `prefer-is-nil`, and the effective config of `app/(auth)/layout.tsx` (214 rules, one file read) has none. So nothing is copied from it.

The rule: `react/no-multi-comp` from `eslint-plugin-react` 7.37.5, already installed and already configured for `src/**/*.{ts,tsx}`. No dependency and no custom rule.

Current violations at 909174b, 40 files linted: 3 reports in 2 files. Command, from `services/console-client`: `eslint --rule 'react/no-multi-comp: error' src`.

- `ui/vehicle-map.tsx` line 309 (`DebugReadout`) and line 331 (`Attribution`): 261202-sob splits this file, hence the dependency.
- `ui/vehicle-legend.tsx` line 22 (`LegendEntry`): outside sob's file, so Task 1 splits it here.

Probed on 2026-12-02 with piped input through the project's config: reported are two arrow components, an exported one plus a private one, a `memo` component plus another, a class component plus another. Not reported: one component, a lower-case render helper, JSX inside `useMemo`, and a second component that returns only a string (a miss).

Choices made by the planner (discretion): severity error; the rule's `ignoreStateless` option stays off, because with it two arrow components give 0 reports; test files are not exempt, since the instruction names no exception.

Output: one new component file, three edited files, no dependency change.
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@CLAUDE.md
@docs/engineering-practices/CONSTITUTION.md
@docs/engineering-practices/ENGINEERING_PREFERENCES.md
@services/console-client/eslint.config.mjs
@services/console-client/src/pages/live-vehicles/ui/vehicle-legend.tsx

If `services/console-client/node_modules` is absent in this checkout, run `pnpm --dir services/console-client install --frozen-lockfile` first.
</context>

<tasks>

<task type="auto">
  <name>Task 1: Give the legend's row its own file</name>
  <files>services/console-client/src/pages/live-vehicles/ui/legend-entry.tsx, services/console-client/src/pages/live-vehicles/ui/vehicle-legend.tsx</files>
  <precondition>261202-sob has landed: `pnpm --dir services/console-client exec eslint --rule 'react/no-multi-comp: error' src` reports exactly one error, in `vehicle-legend.tsx`. A report in any other file means the population differs from this plan: stop and report the files and lines, and do not split a file outside `files_modified`.</precondition>
  <read_first>services/console-client/src/pages/live-vehicles/ui/vehicle-legend.tsx</read_first>
  <action>
Create `legend-entry.tsx` in the same `ui` segment. It holds the `LegendEntry` component, now exported, together with the two things only it uses: the `Rgb` type and the helper that turns a colour into a CSS `rgb()` string. Both stay module-private. Rename that helper from `cssColour` to `formatCssColour`: the Constitution's TypeScript function row asks for a verb first on module-private functions too, and the helper moves in this change anyway.

The component's props and JSX stay as they are; the longer helper name may make Prettier wrap the swatch line, so run the project's formatter on the new file.

In `vehicle-legend.tsx` remove what moved and import `LegendEntry` from `./legend-entry`. `VehicleLegend`, its doc comment, its list markup and its other imports stay. Do not add the new component to the slice's `index.ts`.

No test is added: this is a move of presentational code, and no test renders the legend today. The second verify command compares the moved component with the base revision, ignoring whitespace, the export keyword and the rename.
  </action>
  <verify>
    <automated>pnpm --dir services/console-client run test && pnpm --dir services/console-client run build && pnpm --dir services/console-client exec steiger ./src --fail-on-warnings && pnpm --dir services/console-client run lint && pnpm --dir services/console-client run format:check</automated>
    <automated>bash -c 'd=services/console-client/src/pages/live-vehicles/ui; base="$(git show 909174b:$d/vehicle-legend.tsx)" || exit 1; cmp <(printf "%s\n" "$base" | sed -n "/^const LegendEntry/,\$p" | tr -d "[:space:]") <(sed -n "/^export const LegendEntry/,\$p" $d/legend-entry.tsx | sed -e "s/^export //" -e "s/formatCssColour/cssColour/" | tr -d "[:space:]")'</automated>
    <automated>pnpm --dir services/console-client exec eslint --rule 'react/no-multi-comp: error' src</automated>
  </verify>
  <acceptance_criteria>
    - `rg -c 'const LegendEntry' services/console-client/src/pages/live-vehicles/ui/vehicle-legend.tsx` [HEAD=1 EXPECT==0] (no output counts as 0)
    - `rg -c '^export const LegendEntry = ' services/console-client/src/pages/live-vehicles/ui/legend-entry.tsx` [HEAD=0 EXPECT==1] (the file does not exist at HEAD)
    - Errors of the third verify command: 3 at 909174b, 1 after sob, 0 after this task [HEAD=3 EXPECT==0]
    - The second verify command exits 0.
  </acceptance_criteria>
  <done>Each console source file holds at most one component, the moved component matches the base revision, and the console's tests, build, Steiger, lint and format pass.</done>
</task>

<task type="auto">
  <name>Task 2: Turn the rule on, show it red on two components, and record it</name>
  <files>services/console-client/eslint.config.mjs, docs/engineering-practices/CONSTITUTION.md</files>
  <read_first>services/console-client/eslint.config.mjs; Section 1's "React component" row and Section 3's console linter paragraph and comment policy in docs/engineering-practices/CONSTITUTION.md</read_first>
  <action>
Step A. In `eslint.config.mjs`, add `react/no-multi-comp` with severity error and no options to the existing rules block for `src/**/*.{ts,tsx}`, the one that holds the two other `react/` rules. Give it a comment numbered `3d.` in the file's style: one component per file, exported or not; the option that ignores stateless components stays off, because it exempts function components and every component here is one. The comment does not repeat the rule's name.

Step B, show it red. Run the first verify command. Its input is `vehicle-legend.tsx` as it was at the base revision, a real file with one exported and one private component, piped to ESLint, so nothing is written to the tree. It prints 1. Run it once more without the final `rg` and keep the message for the SUMMARY. Green side: `run lint` over the split tree exits 0.

Step C, Constitution. In Section 1's "React component" row, change the convention to one `PascalCase` arrow-function component per file, exported or not, keeping the rest of the cell, and add `react/no-multi-comp` to the rules named in the enforcement cell. In Section 3, in the console linter paragraph, add one sentence: the rule, the date it was seen red, that it covers test files too, that the stateless option stays off, and that it does not see a component that returns only a string. Keep the table padding.

No preference entry is added: `ENGINEERING_PREFERENCES.md` is for rules a linter cannot fully enforce.
  </action>
  <verify>
    <automated>input="$(git show 909174b:services/console-client/src/pages/live-vehicles/ui/vehicle-legend.tsx)" && printf '%s\n' "$input" | pnpm --dir services/console-client exec eslint --stdin --stdin-filename src/pages/live-vehicles/ui/vehicle-legend.tsx | rg -c 'react/no-multi-comp'</automated>
    <automated>pnpm --dir services/console-client run lint && pnpm --dir services/console-client run format:check</automated>
  </verify>
  <acceptance_criteria>
    Baselines were measured at 909174b. No output counts as 0.
    - The first verify command prints 1 [HEAD=0 EXPECT==1]
    - `rg -c 'react/no-multi-comp' services/console-client/eslint.config.mjs` [HEAD=0 EXPECT==1]
    - Lines matched by `rg -c 'react/no-multi-comp' docs/engineering-practices/CONSTITUTION.md` [HEAD=0 EXPECT==2]
    - `rg -c 'one exported .PascalCase. arrow-function component per file' docs/engineering-practices/CONSTITUTION.md` [HEAD=1 EXPECT==0]
    - `run lint` and `format:check` exit 0, with no disable comment added.
  </acceptance_criteria>
  <done>The rule was read red on a two-component input, the tree lints clean with it, and the Constitution states it.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| none at runtime | a lint config, a moved presentational component and one document; no input path changes |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-261202-sod-01 | Tampering | the new rule silently not applying to console sources | low | mitigate | the red run of Task 2 Step B goes through the final committed config, not a `--rule` flag |
| T-261202-sod-SC | Tampering | package install in a fresh worktree | high | mitigate | `--frozen-lockfile` only; no package is added or changed |
</threat_model>

<verification>
- The rule fails the base revision's `vehicle-legend.tsx` and passes the tree.
- `run test`, `run build`, Steiger, `run lint` and `format:check` are clean.
- Not covered: no unit or browser test looks at the legend. The whitespace-blind comparison and the type check hold the move.
</verification>

<success_criteria>
- A second React component in a file under `services/console-client/src` fails the `eslint` gate step.
- The tree has none.
- The Constitution says so.
</success_criteria>

<output>
Create `.planning/quick/261202-sod-add-a-lint-rule-that-there-can-t-be-2-react-components-in-1/261202-sod-SUMMARY.md` when done. It records:

- For the user: kanban-board-frontend has no such rule; the one used is `react/no-multi-comp`.
- The red lint message as printed, and the violations before (3 reports in 2 files at 909174b) and after.
- The rename of the colour helper.
- What the rule does not see.
- Not done: `rushmore update` was not run (the Constitution was edited by hand); the React component row of `docs/rushmore/entity-router-polyglot.md` is left as it is, since it still describes the layout from before the console had code.
</output>
