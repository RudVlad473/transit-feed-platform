---
phase: 261202-soa
plan: 01
subsystem: console-client, console-server deployment
tags: [refactor, build-time-config, kustomize]
requires: []
provides:
  - project.toml [map] style_url, built into the console client through __PROJECT_SETTINGS__
affects: [261202-sob, deploy/base/console-server, tests/browser]
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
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
  deleted:
    - services/console-client/src/shared/api/fetch-client-config.ts
    - services/console-client/src/shared/api/fetch-client-config.test.ts
    - deploy/base/console-server/config.json
key-decisions:
  - "The map style URL is a build-time setting, project.toml [map] style_url (user decision, 2026-12-02); the runtime config file is gone"
  - "The exception to PLAT-07 is recorded only in the ADR-tech-0011 note; PLAT-07 and the architecture text are unchanged"
actuals:
  tasks: 3
  commits: 3
commits: 3
plan_head_before: aa2dc530a1e032764a59c1e5558302420a8b2c3f
plan_head_after: cf1455576e289a6703b14d5d3c97c161e5044e7f
completed: 2026-12-02
status: complete
---

# Quick 261202-soa: map style URL built into the console client Summary

The console now carries the map style URL in its bundle from `project.toml`; the served config file, its ConfigMap, the second init container, the fetch module and the page's effect are deleted. Static checks pass. Nothing was applied to the cluster and no browser run was made, so the deployment is not verified.

| Task | Commit | What |
|------|--------|------|
| 1 | `4cf92a1` | `[map] style_url`, page reads `PROJECT_SETTINGS`, module and test deleted, `project.toml` header corrected |
| 2 | `bd2315c` | served file, generator, `client-config` init container and volume removed; browser spec takes a literal origin |
| 3 | `cf14555` | ADR note, Constitution, naming router, PROJECT.md, SERVE-03, finding IN-07 |

## Verification run

- Console client: `build`, 152 tests in 11 files, Steiger, ESLint and Prettier passed. The built bundle holds `styles/dark`.
- The page has no line matching `useEffect|useState|let current|fetchClientConfig` (6 before).
- Rendered local-services overlay: `check_workload_spec.py` passed (2 workloads), `kubeconform` 7 of 7 valid, 0 lines naming the old home (9 before). console-server has init container `client-assets` and volumes `client-assets`, `tmp`; the init container keeps `readOnlyRootFilesystem: true`.
- Browser project: `tsc6` and lint passed, 14 tests listed (14 before), 0 lines naming `mapOrigin` (6 before). The tests themselves were not run.
- Tracked lines naming the old home outside planning records, ADR 0011 and CLAUDE.md: 0 (63 at `aa2dc53`).

No test was added, so no line was flipped.

## Consequences

- The https and absolute-URL check went with the parser. Nothing validates the value at build time; the Content-Security-Policy still limits the origins. A missing `[map]` table would build and then fail at load.
- Changing the style URL now needs a console-client image build; one image no longer serves every environment.
- For this value the image carries its own configuration, an exception to PLAT-07, recorded in the ADR note only.
- IN-06 (origin stated twice, in `project.toml` and `PLATFORM_CSP_EXTRA_ORIGINS`) stays open. The browser suite, run by hand, is what would notice a disagreement.

## Not done

- The cluster block of the plan's `<verification>` was not run. When it is: `up_cluster.fish` applies without pruning, so a `console-server-client-config-<hash>` ConfigMap is expected to remain and needs deleting by name. The 404 on `/config.json` is expected but not observed.
- The console image was not built; the Dockerfile already copies `project.toml`.
- `gate.fish` (including `trivy config`) was not run; it is once, at the end of the batch.
- `rushmore update` (deploy config changed) was not run.
- The frame-time measurement was not re-run: the style value is unchanged.

## Deviations from Plan

None in the changes. Two notes:

- The plan expected 151 tests; there are 152, from 168 at the current base less the 16 deleted (the plan counted at `909174b`; the 168 is that arithmetic, not a run).
- The review ledger's frontmatter counter still says `open: 35` with two findings now marked fixed (WR-04 before this plan, IN-07 now). It was left as is.

The commits-ledger file of the executor protocol was not written; `plan_head_before` is the HEAD observed before the first commit.

## For 261202-sob

`VehicleMap` keeps the props `styleUrl` and `live` and is still imported by `live-vehicles-page.tsx`. No `configured-vehicle-map.tsx` and no Suspense boundary exist. `vehicle-map.tsx` was not edited.

## Self-Check: PASSED

Commits `4cf92a1`, `bd2315c`, `cf14555` are on `main` (3 commits in `aa2dc53..HEAD`). The three deleted files are in the commits of tasks 1 and 2. `BATCH.json` and the untracked todo file were left alone; this SUMMARY and the PLAN are not committed by this run.
