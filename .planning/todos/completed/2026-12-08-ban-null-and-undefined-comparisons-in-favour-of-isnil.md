---
created: 2026-12-08
title: Ban explicit null and undefined comparisons in TypeScript in favour of es-toolkit isNil
area: console-client, browser tests
files:
  - services/console-client/eslint.config.mjs
  - tests/browser/eslint.config.mjs
---

## Problem

User, 2026-12-08: "we should ban explicit null/undefined comparisons in favour of es toolkit isNil". At the time of
asking, `rg` over the TypeScript of `services`, `tests` and `scripts` found 22 matches in 11 files, and es-toolkit
was in neither `package.json`. Plan 04-12 was still adding code, so count again.

## Solution

Add es-toolkit, replace every comparison with `isNil` (`!isNil` for the negated forms), including
`typeof x === "undefined"`, and hold it with a lint rule in both ESLint configs. The lint config is the rule's only
definition: nothing goes in the Constitution's prose. See the rule fail on a comparison before calling it done.

`isNil` matches both null and undefined: check each `=== null` and `=== undefined` site whose type holds both and
tells them apart.

In the same change, replace the hand-written `isRecord` in
`services/console-client/src/entities/vehicle/model/vehicle-backlog.ts` with es-toolkit's `isPlainObject` (user,
2026-12-08). No lint rule for this one.

Run it after plan 04-12 and before 04-13, so the later plans are written under the rule.
