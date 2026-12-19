---
created: 2026-12-19T00:00:00.000Z
title: Bundle the Gradle build and the scanner configs out of the root
area: structure
severity: maintainability
---

## Problem

The root shows the Gradle build (`gradlew`, `gradlew.bat`, `gradle/`, `settings.gradle.kts`, `buildSrc/`,
`config/`), so the project reads as Java first. The user (2026-12-19): "i want us to groom and bundle it similarly to
shared/typescript-config". Run it as a quick task after the CI speed-up (`261219-mqp`), which edits the same
`gate.fish`.

## Solution

Target layout (user approved, 2026-12-19). It replaces the folder names in the bullets below, so each folder moves
once:

- `shared/configs/`: `typescript/` (package name unchanged), `java/` (the Gradle build), `python/`, `supply-chain/`.
- `shared/libs/`: `event-log/`, `observability/`, `container-fixtures/`, `schema-registry/`.
- `shared/router.md` says what goes where, like `deploy/router.md`.
- Update the uv and pnpm workspaces, the Dockerfiles, the Gradle settings and the gate; every image has to build.

- Move the whole Gradle build into one folder under `shared/`: the settings file points at
  `services/console-server` and `shared/event-log/java`, and `buildSrc/` stays beside it. Verify with
  `gradle check` and the console-server image build.
- Move `trivy.yaml`, `.trivyignore.yaml`, `osv-scanner.toml` and `.gitleaks.toml` to `shared/supply-chain/`, each
  passed to its tool by flag.
- Folders are named by concern, as `typescript-config` is, not by tool (user approved, 2026-12-19): the Gradle build
  goes to `shared/java-config/`, the scanner configs to `shared/supply-chain/`.
- Python gets `shared/python-config/` too, even if it holds only lint settings (user, 2026-12-19). Move what each
  tool can read from there (ruff by `extend`, sqlfluff and basedpyright if their config can point there, to be
  checked); the root `pyproject.toml` keeps the uv workspace. Verify that each tool still applies the same rules.
- Not asked for yet: `sgconfig.yml`, `skaffold.yaml`, `schemas/` into `contracts/`, `project.toml`. The `schemas/`
  question overlaps `2026-12-18-regroup-folders-after-phase-05-3.md`.
