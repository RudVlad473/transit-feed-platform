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

- Move the whole Gradle build into one folder under `shared/`: the settings file points at
  `services/console-server` and `shared/event-log/java`, and `buildSrc/` stays beside it. Verify with
  `gradle check` and the console-server image build.
- Move `trivy.yaml`, `.trivyignore.yaml`, `osv-scanner.toml` and `.gitleaks.toml` to `shared/supply-chain/`, each
  passed to its tool by flag.
- Folder name open: recommended is by concern, as `typescript-config` is (`shared/java-config/`), not by tool
  (`shared/pnpm/`, `shared/uv/`). Not yet confirmed by the user.
- Not asked for yet: `sgconfig.yml`, `skaffold.yaml`, `schemas/` into `contracts/`, `project.toml`. The `schemas/`
  question overlaps `2026-12-18-regroup-folders-after-phase-05-3.md`.
