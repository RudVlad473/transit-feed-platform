---
phase: 261202-soa
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - project.toml
  - services/console-client/src/shared/config/project-settings.ts
  - services/console-client/src/shared/api/index.ts
  - services/console-client/src/pages/live-vehicles/ui/live-vehicles-page.tsx
  - deploy/base/console-server/deployment.yaml
  - deploy/base/console-server/kustomization.yaml
  - tests/browser/cluster-smoke.spec.ts
  - docs/adr/tech/0011-basemap-tiles-openfreemap.md
  - docs/engineering-practices/CONSTITUTION.md
  - docs/rushmore/entity-router-polyglot.md
  - .planning/PROJECT.md
  - .planning/REQUIREMENTS.md
  - .planning/phases/01-thin-path/01-REVIEW-DISPOSITION.md
files_deleted:
  - services/console-client/src/shared/api/fetch-client-config.ts
  - services/console-client/src/shared/api/fetch-client-config.test.ts
  - deploy/base/console-server/config.json
autonomous: true
requirements: []

must_haves:
  truths:
    - "The map style URL is stated in project.toml as [map] style_url and is built into the console client; the page fetches no configuration and has no effect, loading state or failure state for it."
    - "The map is given the same style as before, https://tiles.openfreemap.org/styles/dark."
    - "The served config file, its ConfigMap, the second init container and the fetch module with its test no longer exist."
    - "The rendered local-services overlay shows console-server with one hardened init container (client-assets) and the volumes client-assets and tmp."
    - "No React use or Suspense is added, and no committed test is added."
    - "No living document describes the style URL as runtime configuration."
  artifacts:
    - path: "project.toml"
      provides: "[map] style_url, and a header that says how the client really reads the file"
    - path: "docs/adr/tech/0011-basemap-tiles-openfreemap.md"
      provides: "the dated note that replaces 'the style URL is configuration'"
  key_links:
    - from: "services/console-client/src/pages/live-vehicles/ui/live-vehicles-page.tsx"
      to: "services/console-client/src/shared/config/project-settings.ts"
      via: "PROJECT_SETTINGS.map.style_url passed as VehicleMap's styleUrl"
    - from: "services/console-client/vite.config.ts"
      to: "project.toml"
      via: "the existing __PROJECT_SETTINGS__ define (unchanged)"
    - from: "deploy/base/console-server/deployment.yaml"
      to: "project.toml"
      via: "PLATFORM_CSP_EXTRA_ORIGINS is the origin of style_url; stated twice, no static check (IN-06)"
---

<!-- planner-discipline-allow: config.json -->
<!-- planner-discipline-allow: client-config -->
<!-- planner-discipline-allow: map_style_url -->
<!-- planner-discipline-allow: mapStyleUrl -->
<!-- planner-discipline-allow: fetchClientConfig -->
<!-- planner-discipline-allow: fetch-client-config -->
<!-- planner-discipline-allow: parseClientConfig -->
<!-- planner-discipline-allow: ClientConfigResult -->
<!-- planner-discipline-allow: mapOrigin -->

<objective>
Remove the console's runtime configuration file altogether (user decision, 2026-12-02, replacing the earlier plans for this item). The map style URL moves to `project.toml` and reaches the client at build time through the existing `__PROJECT_SETTINGS__` constant. With it go the fetch and parse module and its test, the page's effect, its loading and failure states, the served JSON file, its configMapGenerator and the second init container.

Purpose: one value that never differed between environments no longer needs a fetch, a parser, two page states and a pod step.

Output: three files deleted, the manifests, one browser spec and the records repointed.

Every reader and mention (searched with `git grep` over tracked files at 909174b):

| Where | What happens |
|---|---|
| `shared/api/fetch-client-config.ts`, its test (16 cases), the export in `shared/api/index.ts` | deleted (task 1) |
| `live-vehicles-page.tsx` | reads `PROJECT_SETTINGS` (task 1) |
| `project.toml` | gets `[map]`; its header names a generator script and a gate that do not exist, and is corrected (task 1) |
| `deploy/base/console-server/` (JSON file, `kustomization.yaml`, `deployment.yaml`) | removed or rewritten (task 2) |
| `tests/browser/cluster-smoke.spec.ts` | reads the served file for the map origin; takes a literal instead (task 2) |
| ADR 0011, `CONSTITUTION.md`, `entity-router-polyglot.md`, `PROJECT.md`, SERVE-03, finding IN-07 | updated (task 3) |
| `tests/e2e` (`ThinPathStack.java` and the rest) | no change: no reference to the file or key; it mounts no client assets and sets `PLATFORM_CSP_EXTRA_ORIGINS` empty |
| `SecurityHeadersFilter` and its test | no change: it reads only the environment variable |
| `scripts/checks`, `gate.fish`, `scripts/cluster`, test-map files, `.trivyignore.yaml`, `.dockerignore`, console Dockerfile | no change: none names the file, key or ConfigMap; `check_test_map.py` does not cover console-client; the Dockerfile already copies `project.toml` |
| `README.md`, `HIGH-LEVEL-ARCHITECTURE.md`, `docs/stack`, `PERFORMANCE.md`, `LESSONS_LEARNED.md` | no change: they name the tiles or the style, not the file |
| `.planning/phases/**` (other than the ledger), `.planning/intel/**`, `STATE.md` decision log | history, left as written; `STATE.md` belongs to the orchestrator |

Consequences to repeat in the SUMMARY:
- The https and absolute-URL check goes with the parser. Nothing validates the value at build time; the Content-Security-Policy still limits the origins the page can load from. A missing `[map]` table would build and then fail at load, as the trail settings already would.
- Changing the style URL now needs a console-client image build; one image no longer serves every environment.
- PLAT-07 (marked done) and `HIGH-LEVEL-ARCHITECTURE.md` say workloads take configuration from outside the image. For this value that stops being true. The ADR note records the exception; neither text is reworded. Ask the user whether they should be.
- IN-06 (origin stated twice) stays. No cheap static check fits: `check_workload_spec.py` reads rendered manifests only, so a rule would be new code and tests. The browser suite, run by hand, is what would notice a disagreement.

For 261202-sob: `VehicleMap` keeps the props `styleUrl` and `live` and is still imported by `live-vehicles-page.tsx`. No `configured-vehicle-map.tsx` and no Suspense boundary are created. The basemap effect in `vehicle-map.tsx` is not part of this plan.
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@.planning/quick/261202-soa-wtf-is-this-lmao-useeffect-let-current-true-void-fetchclient/261202-soa-DECISION.md
@CLAUDE.md
@docs/engineering-practices/CONSTITUTION.md
@docs/engineering-practices/ENGINEERING_PREFERENCES.md
@project.toml
@services/console-client/vite.config.ts
@services/console-client/src/shared/config/project-settings.ts
@services/console-client/src/shared/api/index.ts
@services/console-client/src/pages/live-vehicles/ui/live-vehicles-page.tsx

If `node_modules` is absent in `services/console-client` or `tests/browser`, run `pnpm --dir <that directory> install --frozen-lockfile` first.

Tasks 1 and 2 were tried on a scratch copy at 909174b (since deleted): type check, lint, Prettier, Steiger and `vite build` were clean, 151 tests passed (167 less the 16 deleted), the URL was in the bundle, and the rendered overlay passed `check_workload_spec.py` and `kubeconform` with one init container left. The browser spec edit and the cluster were not tried.
</context>

<tasks>

<task type="auto">
  <name>Task 1: Build the style URL into the client and delete the runtime config module</name>
  <files>project.toml, services/console-client/src/shared/config/project-settings.ts, services/console-client/src/pages/live-vehicles/ui/live-vehicles-page.tsx, services/console-client/src/shared/api/index.ts, services/console-client/src/shared/api/fetch-client-config.ts, services/console-client/src/shared/api/fetch-client-config.test.ts</files>
  <read_first>project.toml, services/console-client/src/pages/live-vehicles/ui/live-vehicles-page.tsx, services/console-client/src/shared/config/project-settings.ts, deploy/base/console-server/config.json</read_first>
  <action>
1. `project.toml`: add a `[map]` table before `[trail]` with `style_url = "https://tiles.openfreemap.org/styles/dark"` (today's value). Its comment, in the file's one-key-one-source style: OpenFreeMap's dark style (ADR-tech-0011, the user's decision of 2026-11-29), a build-time setting since 2026-12-02; its origin is stated again as `PLATFORM_CSP_EXTRA_ORIGINS` in the console-server deployment manifest, so change both. Replace the header's last three-line paragraph, which describes a generator and a gate check that do not exist, with the truth: the client's `vite.config.ts` parses the file and injects it as `__PROJECT_SETTINGS__`, `project-settings.ts` types it by hand, and nothing checks that the two agree.
2. `project-settings.ts`: add `readonly map: { readonly style_url: string };` to the type.
3. `live-vehicles-page.tsx`: render `VehicleMap` directly inside the map section with `styleUrl={PROJECT_SETTINGS.map.style_url}` and `live`, importing `PROJECT_SETTINGS` from `@/shared/config`. Remove the effect, its flag, the state, the conditional with both messages and the imports they leave unused. Heading, section classes and aria-label stay.
4. Delete `fetch-client-config.ts` and `fetch-client-config.test.ts` (the cases test only the deleted parser) and remove the export line from `shared/api/index.ts`.

Per the user decision: no React `use`, no Suspense, no replacement validator, no new test. Do not edit `vite.config.ts`, the Dockerfile or `vehicle-map.tsx`.
  </action>
  <verify>
    <automated>pnpm --dir services/console-client run build && pnpm --dir services/console-client run test && pnpm --dir services/console-client exec steiger ./src --fail-on-warnings && pnpm --dir services/console-client run lint && pnpm --dir services/console-client run format:check</automated>
    <automated>rg --no-ignore -q 'styles/dark' services/console-client/dist/assets</automated>
    <automated>rg -n 'useEffect|useState|let current|fetchClientConfig' services/console-client/src/pages/live-vehicles/ui/live-vehicles-page.tsx; test $? -eq 1</automated>
  </verify>
  <acceptance_criteria>
    - Files of the built assets that hold the style path: [HEAD=0 EXPECT>0].
    - Matching lines in the page: [HEAD=6 EXPECT==0].
    - The full console suite passes; the only test file removed is the config module's.
  </acceptance_criteria>
  <done>The client builds with the URL inside its bundle and holds no code that fetches a configuration.</done>
</task>

<task type="auto">
  <name>Task 2: Remove the served file from the deployment and from the browser spec</name>
  <files>deploy/base/console-server/config.json, deploy/base/console-server/kustomization.yaml, deploy/base/console-server/deployment.yaml, tests/browser/cluster-smoke.spec.ts</files>
  <read_first>deploy/base/console-server/deployment.yaml, deploy/base/console-server/kustomization.yaml, tests/browser/cluster-smoke.spec.ts, deploy/components/hardened-workload/baseline/kustomization.yaml</read_first>
  <action>
1. Delete `deploy/base/console-server/config.json`. In `kustomization.yaml` remove the `configMapGenerator` block and the comment above it.
2. `deployment.yaml`: remove the second init container (`client-config`) with the three-line comment above it, and the `client-config` volume. Drop the served file from the header's first line. Rewrite the comment above `PLATFORM_CSP_EXTRA_ORIGINS`: the origin of `[map] style_url` in `project.toml`, which is built into the console client; style, tiles, glyphs and sprites all come from it; change both together. Keep the variable's value, the `client-assets` init container and volume, and the `hardening.local/init-containers` annotation, which the remaining init container still needs.
3. `cluster-smoke.spec.ts`: replace the `mapOrigin(request)` helper and its comment with a module constant `MAP_ORIGIN = "https://tiles.openfreemap.org"` beside `ATTRIBUTION`, commented as ADR-tech-0011's origin, written as a literal on purpose (X-02: the expected value is not read from the project's own settings). Use it at all five call sites, drop the `request` fixture those five tests no longer use, and drop the then-unused `APIRequestContext` type import. Test titles and assertions otherwise unchanged.
  </action>
  <verify>
    <automated>kustomize build deploy/overlays/local-services | uv run python scripts/checks/check_workload_spec.py && kustomize build deploy/overlays/local-services | kubeconform -ignore-missing-schemas</automated>
    <automated>kustomize build deploy/overlays/local-services | rg 'client-config|(^|[^a-zA-Z])config\.json|map_style_url'; test $? -eq 1</automated>
    <automated>test "$(kustomize build deploy/overlays/local-services | yq -N -r 'select(.kind=="Deployment" and .metadata.name=="console-server") | (.spec.template.spec.initContainers[].name, .spec.template.spec.volumes[].name)' | paste -sd, -)" = "client-assets,client-assets,tmp"</automated>
    <automated>test "$(kustomize build deploy/overlays/local-services | yq -N -r 'select(.kind=="Deployment" and .metadata.name=="console-server") | .spec.template.spec.initContainers[].securityContext.readOnlyRootFilesystem' | paste -sd, -)" = "true"</automated>
    <automated>pnpm --dir tests/browser exec tsc6 --noEmit -p . && pnpm --dir tests/browser run lint && pnpm --dir tests/browser exec playwright test --list</automated>
    <automated>rg -n 'mapOrigin' tests/browser/cluster-smoke.spec.ts; test $? -eq 1</automated>
  </verify>
  <acceptance_criteria>
    - Matching lines of the rendered overlay: [HEAD=9 EXPECT==0].
    - Init container and volume names, in order: HEAD is client-assets, client-config, client-assets, client-config, tmp; expected client-assets, client-assets, tmp.
    - Guard, not a measure of the change: the browser project still lists the 14 tests it lists at 909174b.
    - Lines naming the old helper in the spec: [HEAD=6 EXPECT==0].
  </acceptance_criteria>
  <done>The rendered overlay has no trace of the served file, the remaining init container keeps the hardening, and the browser spec compiles, lints and lists all its tests.</done>
</task>

<task type="auto">
  <name>Task 3: Repoint the records and prove no reader is left</name>
  <files>docs/adr/tech/0011-basemap-tiles-openfreemap.md, docs/engineering-practices/CONSTITUTION.md, docs/rushmore/entity-router-polyglot.md, .planning/PROJECT.md, .planning/REQUIREMENTS.md, .planning/phases/01-thin-path/01-REVIEW-DISPOSITION.md</files>
  <read_first>docs/adr/tech/0011-basemap-tiles-openfreemap.md, .planning/phases/01-thin-path/01-REVIEW-DISPOSITION.md</read_first>
  <action>
1. ADR 0011: append one bullet under Consequences, after the 2026-11-29 one, dated 2026-12-02; leave earlier bullets as written. It records: the user decided the style URL is a build-time setting, `[map] style_url` in `project.toml`, which Vite puts into the console-client bundle; `config.json`, its `map_style_url` key, its ConfigMap, the `client-config` init container and the page's loading and failure states are removed. It replaces "the style URL is configuration, so switching source needs no code change" and the statement that the configuration mechanism is unchanged: switching source now means editing `project.toml` and `PLATFORM_CSP_EXTRA_ORIGINS` and building the console-client image, so one image no longer serves every environment. For this value the image carries its own configuration, an exception to PLAT-07. The page no longer checks that the URL is https; the Content-Security-Policy still limits the origins. Provider, style and attribution are unchanged.
2. `CONSTITUTION.md`: in Section 1, the sentence about `project.toml` also says the map style URL lives there; in the TypeScript function row, replace the example path with `pages/live-vehicles/api/fetch-basemap-style.ts`. Section 6 describes no init container or ConfigMap of console-server and needs no edit.
3. `entity-router-polyglot.md`: in the verb table, remove `fetchClientConfig` and `parseClientConfig` from the examples (the other examples in both rows remain); in the file-name bullet, use `fetch-basemap-style.ts`.
4. `PROJECT.md` (the ADR-tech-0011 bullet) and `REQUIREMENTS.md` (SERVE-03's parenthetical): the style URL is a build-time setting in `project.toml`, amended 2026-12-02. Do not reword PLAT-07.
5. Review ledger: set IN-07 to `fixed` in the frontmatter entry and the table row, source "module deleted (2026-12-02, quick 261202-soa)". IN-06 stays `open`.
  </action>
  <verify>
    <automated>git grep -n -E '(^|[^a-zA-Z])config\.json|map_style_url|mapStyleUrl|fetchClientConfig|fetch-client-config|parseClientConfig|ClientConfigResult|client-config' -- . ':!.planning' ':!CLAUDE.md' ':!docs/adr/tech/0011-basemap-tiles-openfreemap.md'; test $? -eq 1</automated>
    <automated>rg -q '2026-12-02' docs/adr/tech/0011-basemap-tiles-openfreemap.md && rg -q '^\| IN-07 \| info \| fixed ' .planning/phases/01-thin-path/01-REVIEW-DISPOSITION.md</automated>
  </verify>
  <acceptance_criteria>
    - Tracked lines still naming the old home, outside planning records, the ADR's history and CLAUDE.md (which names GSD's own planning settings file): [HEAD=63 EXPECT==0].
    - Dated lines in ADR 0011: [HEAD=0 EXPECT>0].
  </acceptance_criteria>
  <done>Every living document points at `project.toml`, and the repository-wide search finds no reader of the old file.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| repository to console-client image | the style URL is now a reviewed constant baked at build, not a file served at run time |
| browser to map origin | limited by the Content-Security-Policy, unchanged |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-261202-soa-01 | Tampering | `style_url` no longer checked for https | medium | mitigate | `PLATFORM_CSP_EXTRA_ORIGINS` keeps its one https origin; the value changes only by a reviewed commit |
| T-261202-soa-02 | Denial of service | wrong or missing `style_url` gives a blank map | low | accept | build output is checked for the URL in task 1; the browser suite catches it on the cluster |
| T-261202-soa-03 | Elevation of privilege | console-server pod's init containers | low | mitigate | one fewer container and ConfigMap mount; task 2 asserts the remaining one keeps `readOnlyRootFilesystem` |
| T-261202-soa-SC | Tampering | package installs | high | mitigate | no package is added; only frozen-lockfile installs if a checkout has none |
</threat_model>

<verification>
- Static, per plan: the `<verify>` blocks above, including the rendered overlay. No test is added.
- On the cluster, once, from the main checkout after the batch is merged (one shared cluster, so not from a worktree):

```bash
fish scripts/cluster/up_cluster.fish
fish scripts/cluster/check_console_assets.fish   # 0: the cluster serves the new bundle
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:18473/config.json   # expected 404, not yet observed
pnpm --dir tests/browser exec playwright test    # map tiles, request origins, buildings
kubectl --context k3d-hsl -n hsl-platform get configmap
```

  `up_cluster.fish` applies without pruning, so the last command is expected to still list a `console-server-client-config-<hash>` ConfigMap: delete it by that name. The SUMMARY says whether this block was run, and does not call the deployment verified if it was not.
- `trivy config` over the overlays runs in `fish scripts/checks/gate.fish --fast`, once at the end of the batch (Constitution Section 5).
- The style value is unchanged, so the frame-time measurement is not re-run. `rushmore update` (deploy config changed) is not part of this plan; say so in the SUMMARY.
</verification>

<success_criteria>
- `project.toml` is the one place the style URL is written for the client.
- The served JSON file, its ConfigMap, the init container, the module, its test and both page states are gone, with no tracked reader left.
- The rendered overlay and the console suite, build, lint and Steiger pass.
</success_criteria>

<output>
Create `.planning/quick/261202-soa-wtf-is-this-lmao-useeffect-let-current-true-void-fetchclient/261202-soa-SUMMARY.md` when done.
</output>
