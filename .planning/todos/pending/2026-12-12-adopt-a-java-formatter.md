---
created: 2026-12-12T00:00:00.000Z
title: Adopt a Java formatter, refactor what it exposes, and reformat in one commit that blame ignores
area: console-server
severity: maintainability
files:
  - services/console-server/build.gradle.kts
  - scripts/checks/gate.fish
  - .git-blame-ignore-revs
  - docs/engineering-practices/CONSTITUTION.md
---

## Request

User, 2026-12-12: file the Java formatter as a todo "with refactoring included and a single formatting commit that's
ignored to preserve git history".

## Problem

Java has no formatter. The gate checks format for Python (`ruff format`) and TypeScript (Prettier) only;
Checkstyle and Error Prone check rules, not layout. The Constitution still records the choice as an open proposal
("The Java formatter is not chosen: Spotless with google-java-format is the proposal").

## Work

1. Add Spotless with google-java-format, pinned. It is a new tool, so it needs the user's approval and a pin
   (Constitution Section 4); the lockfile changes with it.
2. Wire the check into the gate beside the other format checks, and add the write task to mise.
3. **One formatting commit** that holds only the formatter's output: no hand edit, no config change.
4. Add that commit's full SHA to `.git-blame-ignore-revs` in the following commit (GitHub reads the file by
   itself; locally it needs `git config blame.ignoreRevsFile .git-blame-ignore-revs`, so set that up too). Do not
   squash or rebase the formatting commit afterwards: its SHA would change and the entry would stop working.
5. Refactor what the reformat exposes, in separate commits after it, so blame still shows the real changes.
6. Replace the Constitution's proposal line with the rule's enforcement (or drop it if the gate fully holds it).

Land it when no other branch holds Java changes, since a whole-tree reformat conflicts with them.

## Open

- Which refactoring is wanted beyond what the formatter exposes. The user did not say; ask before starting step 5.
