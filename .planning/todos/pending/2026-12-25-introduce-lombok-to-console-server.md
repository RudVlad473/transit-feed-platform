---
created: 2026-12-25T11:29:28.681Z
title: Introduce Lombok to console-server
area: tooling
severity: minor
files:
  - services/console-server/build.gradle.kts
  - services/console-server/gradle.lockfile
  - services/console-server/src/main/java
---

## Problem

The user asked on 2026-12-25 to introduce Lombok to `console-server`. No further reason was given.

Counted that day over the 83 main Java files, while Phase 6 was still adding to them: 39 declare a record, 24 hold `private final` fields, 4 call `LoggerFactory`. Records already cover the value types, so what Lombok would remove is mostly constructors and logger declarations.

## Solution

TBD. Adding the dependency changes `gradle.lockfile`, and the Constitution and the architecture tests may need a line on which annotations are allowed.
