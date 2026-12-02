---
phase: 261202-soe
plan: 01
type: execute
wave: 5
depends_on: ["261202-so7", "261202-so9", "261202-sob", "261202-sod"]
files_modified:
  - services/console-client/src/pages/live-vehicles/config/view.ts
  - services/console-client/src/pages/live-vehicles/config/buildings.ts
  - services/console-client/src/pages/live-vehicles/config/lighting.ts
  - services/console-client/src/pages/live-vehicles/config/ground.ts
  - services/console-client/src/pages/live-vehicles/config/basemap.ts
  - services/console-client/src/pages/live-vehicles/config/trail-style.ts
  - services/console-client/src/pages/live-vehicles/lib/trail-colour.ts
  - services/console-client/src/pages/live-vehicles/lib/create-trails-layer.ts
  - services/console-client/src/pages/live-vehicles/lib/create-buildings-layer.ts
  - services/console-client/src/pages/live-vehicles/lib/create-ground-layer.ts
  - services/console-client/src/pages/live-vehicles/lib/lighting-effects.ts
  - services/console-client/src/pages/live-vehicles/api/use-basemap-style.ts
  - services/console-client/src/pages/live-vehicles/ui/vehicle-legend.tsx
  - services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx
  - services/console-client/eslint.config.mjs
  - docs/engineering-practices/ENGINEERING_PREFERENCES.md
  - docs/engineering-practices/CONSTITUTION.md
  - docs/engineering-practices/PERFORMANCE.md
  - docs/engineering-practices/LESSONS_LEARNED.md
  - docs/adr/tech/0010-console-frontend-and-map-stack.md
  - docs/rushmore/entity-router-polyglot.md
  - .planning/todos/pending/2026-11-30-add-a-map-detail-level-control-with-the-lowest-as-default.md
  - .planning/todos/pending/2026-11-30-keep-the-3d-buildings-visible-at-every-zoom.md
files_deleted:
  - services/console-client/src/pages/live-vehicles/config/map.ts
autonomous: true
requirements: []

must_haves:
  truths:
    - "Each of VIEW, BUILDINGS, LIGHTING, GROUND, BASEMAP and TRAIL_STYLE is declared alone in its own file, with the same values and comments, and map.ts is gone."
    - "Every reader imports an object from that object's file; no module gathers the six again."
    - "ESLint fails a console source file that declares a second `as const` object, and the lint run over the tree reports none."
    - "The preference states one `as const` object per file, says how that fits EP-13 and X-04, and names what the check misses."
  artifacts:
    - path: "services/console-client/src/pages/live-vehicles/config/view.ts"
      provides: "VIEW"
      exports: ["VIEW"]
    - path: "services/console-client/src/pages/live-vehicles/config/buildings.ts"
      provides: "BUILDINGS"
      exports: ["BUILDINGS"]
    - path: "services/console-client/src/pages/live-vehicles/config/lighting.ts"
      provides: "LIGHTING"
      exports: ["LIGHTING"]
    - path: "services/console-client/src/pages/live-vehicles/config/ground.ts"
      provides: "GROUND"
      exports: ["GROUND"]
    - path: "services/console-client/src/pages/live-vehicles/config/basemap.ts"
      provides: "BASEMAP"
      exports: ["BASEMAP"]
    - path: "services/console-client/src/pages/live-vehicles/config/trail-style.ts"
      provides: "TRAIL_STYLE"
      exports: ["TRAIL_STYLE"]
    - path: "services/console-client/eslint.config.mjs"
      provides: "a no-restricted-syntax entry for the second `as const` object in a source file, test files excluded"
      contains: "no-restricted-syntax"
    - path: "docs/engineering-practices/ENGINEERING_PREFERENCES.md"
      provides: "the new X rule one-as-const-object-per-file and the adjusted wording of X-04"
      contains: "one-as-const-object-per-file"
  key_links:
    - from: "services/console-client/src/pages/live-vehicles/lib/trail-colour.ts"
      to: "services/console-client/src/pages/live-vehicles/config/trail-style.ts"
      via: "relative import of TRAIL_STYLE"
    - from: "services/console-client/src/pages/live-vehicles/ui/vehicle-legend.tsx"
      to: "services/console-client/src/pages/live-vehicles/config/trail-style.ts"
      via: "relative import of TRAIL_STYLE"
    - from: "services/console-client/src/pages/live-vehicles/lib/create-trails-layer.ts"
      to: "services/console-client/src/pages/live-vehicles/config/trail-style.ts"
      via: "relative import of TRAIL_STYLE"
    - from: "services/console-client/src/pages/live-vehicles/lib/create-buildings-layer.ts"
      to: "services/console-client/src/pages/live-vehicles/config/buildings.ts"
      via: "relative import of BUILDINGS"
    - from: "services/console-client/src/pages/live-vehicles/lib/create-ground-layer.ts"
      to: "services/console-client/src/pages/live-vehicles/config/ground.ts"
      via: "relative import of GROUND; VIEW comes from view.ts"
    - from: "services/console-client/src/pages/live-vehicles/lib/lighting-effects.ts"
      to: "services/console-client/src/pages/live-vehicles/config/lighting.ts"
      via: "relative import of LIGHTING; VIEW comes from view.ts"
    - from: "services/console-client/src/pages/live-vehicles/api/use-basemap-style.ts"
      to: "services/console-client/src/pages/live-vehicles/config/basemap.ts"
      via: "relative import of BASEMAP"
    - from: "services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx"
      to: "services/console-client/src/pages/live-vehicles/config/view.ts"
      via: "relative import of VIEW"
    - from: "services/console-client/eslint.config.mjs"
      to: "scripts/checks/gate.fish"
      via: "gate step eslint runs the console's lint script, so the rule needs no gate edit"
---

<objective>
One `as const` object per TypeScript file: split `pages/live-vehicles/config/map.ts`, and hold the rule with a lint check and a written preference.

Purpose: the user's instruction for this item, and the user's answer in `261202-soe-DECISION.md`: "dont cluster them" covers the six `as const` objects of `map.ts`, which go one per file with their importers repointed. This also covers enums, which per the user are `as const` objects with a derived type (X-04), never the keyword.

Population, counted at 909174b over the 47 files of `git ls-files '*.ts' '*.tsx' '*.mts' '*.cts'`:

- Files holding two or more `as const` objects: 1, `map.ts`, with 6 (`VIEW`, `BUILDINGS`, `LIGHTING`, `GROUND`, `BASEMAP`, `TRAIL_STYLE`; `git grep -cw 'as const'`). The new lint selector reports exactly 5 times there (objects 2 to 6) and nowhere else, both over the 47 files and through the project's config over `src`.
- Enums today: 0. 261202-so7 and so9 create two (`backlog-kind.ts`, `stream-event-name.ts`), each alone.
- Importers of `map.ts` at 909174b: 3 (`lib/trail-colour.ts`, `ui/vehicle-legend.tsx`, and `ui/vehicle-map.tsx`, which reads all six).
- Importers when this item runs: 8, because 261202-sob splits `vehicle-map.tsx` first. Derived from sob's plan and from the constants each moved block reads today; sob does not edit `map.ts`. The table is in Task 1.
- Other mentions: 8 lines in three documents and two pending todos.

No barrel. Feature-Sliced Design asks for a public API at the slice root (`pages/live-vehicles/index.ts`, which exports only the page), not for one per segment inside a slice: the same slice's `lib` segment holds 7 modules and no index, and `steiger ./src --fail-on-warnings` passes at 909174b. So readers import each file directly.

How the rule fits EP-13 and X-04: EP-13 says what goes into one object (the constants of one concept). The new rule says where an object lives (its own file). "In a group of one concept" in X-04 means the object, and its wording is adjusted so it cannot be read as grouping objects in a file.

The check (discretion): core ESLint `no-restricted-syntax`, no new dependency. Its marker is any `as const` object in a top-level statement, strings or not, because the decision covers configuration objects. It needs no guess about whether a set is closed. Tried on 2026-12-02 with piped and in-memory input: two objects reported (exported or not, with or without `satisfies`, one property or many); one object with its derived type, nested casts inside one object, `as const` arrays and `as const` inside functions passed.

- Misses: objects without `as const`, `as const` arrays, an object that holds a function, re-exports, test files and `tests/browser`.

Output: six new files, one deleted, importers repointed, the lint rule, and the documents.
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@CLAUDE.md
@docs/engineering-practices/CONSTITUTION.md
@docs/engineering-practices/ENGINEERING_PREFERENCES.md
@.planning/quick/261202-soe-1-ts-enum-should-belong-to-1-file-dont-cluster-them/261202-soe-DECISION.md
@services/console-client/eslint.config.mjs
@services/console-client/src/pages/live-vehicles/config/map.ts
</context>

<tasks>

<task type="auto">
  <name>Task 1: Give each of the six map objects its own file and repoint every reader</name>
  <files>services/console-client/src/pages/live-vehicles/config/{map,view,buildings,lighting,ground,basemap,trail-style}.ts, services/console-client/src/pages/live-vehicles/lib/{trail-colour,create-trails-layer,create-buildings-layer,create-ground-layer,lighting-effects}.ts, services/console-client/src/pages/live-vehicles/api/use-basemap-style.ts, services/console-client/src/pages/live-vehicles/ui/vehicle-legend.tsx, services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx, docs/engineering-practices/PERFORMANCE.md, docs/engineering-practices/LESSONS_LEARNED.md, docs/adr/tech/0010-console-frontend-and-map-stack.md, .planning/todos/pending/2026-11-30-add-a-map-detail-level-control-with-the-lowest-as-default.md, .planning/todos/pending/2026-11-30-keep-the-3d-buildings-visible-at-every-zoom.md</files>
  <precondition>261202-sob and sod have landed, `git diff --quiet 909174b -- services/console-client/src/pages/live-vehicles/config/map.ts` exits 0 (the line ranges below hold), and `services/console-client/node_modules` exists in the checkout the task runs in (a fresh worktree gets it with `pnpm --dir services/console-client install --frozen-lockfile`).</precondition>
  <read_first>
    `map.ts`; every file that `rg -n 'config/map"' services/console-client/src` lists; the lines of the documents and todos that the first acceptance command prints.
  </read_first>
  <action>
    <!-- planner-discipline-allow: config/map -->
    Step A, list the readers with `rg -n 'config/map"' services/console-client/src`. If it names a file that is not in this plan's list, repoint that one too and name it in the SUMMARY: a reader left behind does not type check.

    Step B, create six files in the slice's `config` segment. Each holds one object's doc comment and declaration, moved unchanged, with no import and no re-export (no object reads another in code). Line ranges in `map.ts`: `view.ts` takes 1 to 11, `buildings.ts` 13 to 61, `lighting.ts` 63 to 81, `ground.ts` 83 to 92, `basemap.ts` 94 to 103, `trail-style.ts` 105 to 125. Then delete `map.ts`. Add no `index.ts` to the segment.

    Step C, repoint the readers. Each imports every object it uses from that object's file by a relative path, one import line per file, in module path order (`import-x/order`). Nothing else in those files changes. Expected readers after sob and sod, all under `pages/live-vehicles` (the search of Step A is what counts if it differs):
    `lib/trail-colour.ts`, `lib/create-trails-layer.ts` and `ui/vehicle-legend.tsx`: `TRAIL_STYLE`.
    `lib/create-buildings-layer.ts`: `BUILDINGS`.
    `lib/create-ground-layer.ts`: `GROUND` and `VIEW`.
    `lib/lighting-effects.ts`: `LIGHTING` and `VIEW`.
    `api/use-basemap-style.ts`: `BASEMAP`.
    `ui/vehicle-map.tsx`: `VIEW`.

    Step D, repoint the written mentions in the same change. `PERFORMANCE.md`: the `BASEMAP` line names `basemap.ts`, the two `BUILDINGS` lines name `buildings.ts`, each keeping the path style the line already uses. `LESSONS_LEARNED.md`: the sentence is about the past, so name `buildings.ts` as where that comment's object is now. ADR 0010: the `MAX_CACHED_TILES` mention names `buildings.ts`. The detail-level todo lists `basemap.ts` and `buildings.ts` in its `files`; the buildings todo names `buildings.ts` in `files` and in its text. Records of finished work under `.planning/phases` and `.planning/quick` stay as written.

    No test is added: this is a move. The second verify command shows the six files are `map.ts` with nothing changed but blank lines.
  </action>
  <verify>
    <automated>bash -c 'd=services/console-client/src/pages/live-vehicles/config; base="$(git show 909174b:$d/map.ts)" || exit 1; cmp <(printf "%s" "$base" | tr -d "[:space:]") <(cat $d/view.ts $d/buildings.ts $d/lighting.ts $d/ground.ts $d/basemap.ts $d/trail-style.ts | tr -d "[:space:]")'</automated>
    <automated>pnpm --dir services/console-client run test && pnpm --dir services/console-client run build && pnpm --dir services/console-client exec steiger ./src --fail-on-warnings && pnpm --dir services/console-client run lint && pnpm --dir services/console-client run format:check</automated>
  </verify>
  <acceptance_criteria>
    Baselines were measured at 909174b. No output counts as 0.
    - `rg -n '(config/map(\.ts)?\b|(^|[^a-z-])map\.ts\b)' docs services tests .planning/todos | wc -l` [HEAD=11 EXPECT==0] (16 expected just before this task: 8 readers and 8 written mentions)
    - `rg -c '^export const ' services/console-client/src/pages/live-vehicles/config` lists six files, each with 1 (at HEAD: one file with 6).
    - Neither `map.ts` nor `index.ts` exists in that folder.
    - The first verify command exits 0, and the five gates of the second are clean.
  </acceptance_criteria>
  <done>Six files hold one object each with unchanged content, every reader and written mention points at them, the old module is gone, and tests, build, Steiger, lint and format pass.</done>
</task>

<task type="auto">
  <name>Task 2: Fail a second `as const` object in a source file, show it red, and record the rule</name>
  <files>services/console-client/eslint.config.mjs, docs/engineering-practices/ENGINEERING_PREFERENCES.md, docs/engineering-practices/CONSTITUTION.md, docs/rushmore/entity-router-polyglot.md</files>
  <read_first>
    The ESLint config; X-04 and the field order of the other X entries; the preset's EP-13 (`/home/andre/dev/custom-ai-skills/docs/reference/engineering-preferences/ENGINEERING_PREFERENCES.md`); Section 3 of the Constitution (comment policy, console linter paragraph) and the `Role: Utility/Primitive` table in its Section 1 and in the entity router.
  </read_first>
  <action>
    Step A, number the rule: the next free `X-NN` in the preferences file (X-05 at 909174b).

    Step B, add one config block to `eslint.config.mjs` with `files` set to `src/**/*.{ts,tsx}` and `ignores` set to `src/**/*.test.{ts,tsx}` (a test may hold several typed fixtures). It sets `no-restricted-syntax` to error with one entry. Write the per-statement part once, as a named string constant: `:has(TSAsExpression[typeAnnotation.typeName.name='const'] > ObjectExpression):not(:has(:function))`. The entry's `selector` is `Program > ` followed by that part, then ` ~ `, then the part again, so it reports each such statement that has an earlier one among its siblings. Keep this shape: a `:has` argument that chains several child steps did not match in the planner's trial. The `message` gives the fix: this file already declares an `as const` object, move this one into its own kebab-case file named for it, then the rule number. Add a block comment in the file's style naming what the check does not see (the misses of the objective). If a block already sets `no-restricted-syntax` for these files, add the entry to its list: flat config replaces a rule's options and does not merge them.

    Step C, show it red with the first verify command, which pipes the six-object module as it was at 909174b into ESLint under the name of an existing file. It must print 5. Run it once without the final `rg` and keep the message. Green side: `run lint` over the tree. If lint reports a real file, stop and report the file and its objects; add no disable comment.

    Step D, new preference after the last X entry, heading `### X-NN one-as-const-object-per-file`, in the same nine fields and order as the entries above it.
    Rule: a TypeScript module declares at most one `as const` object, an enum (X-04) or a group of configuration values (EP-13), in a `kebab-case.ts` file named for it; its derived type or `satisfies` check stays beside it. Readers import it from that file, and no module gathers several, except a slice's public `index.ts` where Feature-Sliced Design requires it for a reader outside the slice. EP-13 decides what goes into one object; this rule decides where the object lives.
    Why: a file of several objects is named for none of them, and a change to one lands in a file every reader of the others imports.
    Accomplishes: an object is found by its file name, and that file's history is the object's history.
    Bad: six configuration objects of one page's map in one module (the layout split on 2026-12-02).
    Good: `config/view.ts` holds `VIEW`; `config/trail-style.ts` holds `TRAIL_STYLE`.
    Severity: WARNING.
    Mechanical: ESLint `no-restricted-syntax` in the console's config (gate step `eslint`).
    Gap: the check is described in Section 3 of the Constitution; name the misses of the objective.
    Source: user decision 2026-12-02.

    Step E, X-04, in its Rule field only: replace the clause about grouping that follows the type example, so it says one object holds the members of one concept (EP-13), with one such object per file, pointing at the new rule by number and name. Keep the rest of X-04.

    Step F, Constitution. In the `Role: Utility/Primitive` table add a row with Entity Kind "TypeScript constant object": phase and form `runtime · module-as-unit`; convention: an `UPPER_SNAKE_CASE` `as const` object (enum or constant group), one per file, the file `kebab-case.ts` named for it, example `pages/live-vehicles/config/trail-style.ts`; enforcement: `no-restricted-syntax` for a second object and `check-file` for the file name's case (gate step `eslint`), noting that no check ties the file's name to the object's; source: `Spec:` followed by the new number. In Section 3, in the console linter paragraph, add the check with its rule number, the test-file exclusion and the date it was seen red.

    Step G, add the same row to the `Role: Utility/Primitive` table of the entity router; its preamble dates checks as run on 2026-11-27, so this row states its own date. Pad both rows to the columns around them.
  </action>
  <verify>
    <automated>input="$(git show 909174b:services/console-client/src/pages/live-vehicles/config/map.ts)" && printf '%s\n' "$input" | pnpm --dir services/console-client exec eslint --stdin --stdin-filename src/pages/live-vehicles/config/view.ts | rg -c 'no-restricted-syntax'</automated>
    <automated>pnpm --dir services/console-client run lint && pnpm --dir services/console-client run format:check</automated>
    <automated>rg -q '^### X-[0-9]+ one-as-const-object-per-file$' docs/engineering-practices/ENGINEERING_PREFERENCES.md && rg -q 'one such object per file' docs/engineering-practices/ENGINEERING_PREFERENCES.md && rg -q '^\| TypeScript constant object ' docs/engineering-practices/CONSTITUTION.md && rg -q '^\| TypeScript constant object ' docs/rushmore/entity-router-polyglot.md && rg -q 'no-restricted-syntax' docs/engineering-practices/CONSTITUTION.md</automated>
  </verify>
  <acceptance_criteria>
    Baselines were measured at 909174b. No output counts as 0.
    - The first verify command prints 5 [HEAD=0 EXPECT==5] (at HEAD the config has no such rule).
    - `rg -c 'no-restricted-syntax' services/console-client/eslint.config.mjs` [HEAD=0 EXPECT>=1]
    - `rg -c '^### X-[0-9]+ one-as-const-object-per-file$' docs/engineering-practices/ENGINEERING_PREFERENCES.md` [HEAD=0 EXPECT==1]
    - `rg -c 'one such object per file' docs/engineering-practices/ENGINEERING_PREFERENCES.md` [HEAD=0 EXPECT==1]
    - `rg -c '^\| TypeScript constant object ' docs/engineering-practices/CONSTITUTION.md` [HEAD=0 EXPECT==1], and the same for `docs/rushmore/entity-router-polyglot.md` [HEAD=0 EXPECT==1]
    - `run lint` and `format:check` exit 0, with no disable comment added.
    - The `X-NN` number is the same in the lint message, the preference heading, X-04, the Constitution and the router, and no other entry uses it.
  </acceptance_criteria>
  <done>The rule was read red on the old six-object module, the tree lints clean with it, and the preference, Constitution and router state it with its limits.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| browser to third-party tile host | `BUILDINGS.TILEJSON_URL` moves file; its value and the Content-Security-Policy do not change |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-261202-soe-01 | Tampering | a value changed while moving, including the tile URL | low | mitigate | the content comparison of Task 1 against 909174b |
| T-261202-soe-02 | Tampering | the new lint block replacing or being replaced by another `no-restricted-syntax` list | low | mitigate | one list per file set, and the red run through the final config |
| T-261202-soe-SC | Tampering | package install in a fresh worktree | high | mitigate | `--frozen-lockfile` only; no package is added or changed, and a task that seems to need one stops and asks |
</threat_model>

<verification>
- The six files equal the old module apart from blank lines; tests, build, Steiger, lint and format are clean.
- The lint rule fails the old module and passes the tree.
- Existing tests that read the moved objects, unedited: `ui/vehicle-map.test.tsx` from 261202-sob (dropped basemap layer types, the zoom at which buildings show) and `lib/trail-colour.test.ts` (colours). `GROUND` and `LIGHTING` are held by the content comparison and the type check only.
- Not covered: no browser or cluster run and no frame-time measurement (no value, logic, dependency or Content-Security-Policy change). The SUMMARY says so.
</verification>

<success_criteria>
- `map.ts` is gone, six one-object files replace it, and nothing gathers them again.
- A second `as const` object in a console source file fails the `eslint` gate step.
- The preference, Constitution and router state the rule and its limits.
</success_criteria>

<output>
Create `.planning/quick/261202-soe-1-ts-enum-should-belong-to-1-file-dont-cluster-them/261202-soe-SUMMARY.md` when done. It records:

- The readers repointed, and any beyond the plan's list.
- The red lint message as printed.
- That no barrel was added, and why Feature-Sliced Design does not require one here.
- What the lint check does not see.
- That the running app was not exercised, and `rushmore update` was not run: the Constitution and router rows were edited by hand.
</output>
