# Phase 6: History in the UI - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-17
**Phase:** 6-History in the UI
**Areas discussed:** past moments, design scope, frontend workflow, Vercel and prod

| Question | Options offered | Chosen |
|----------|-----------------|--------|
| Extra todos | Vehicle-kind toggles; none; toggles, loading screen and detail level | Toggles |
| Does a past view move? | Frozen; frozen plus live pause button | Frozen |
| Reports over 180 s late | Same rules as live; include them | Same rules |
| Test-feed periods | Labelled; live data only; follow the switch | Free text: show as if live |
| Phone layout | Build; desktop only | Build |
| Hide interface | Build; leave out | Build |
| No recorded data | Simple screen; full design version; nothing | Full design version |
| Token source | Keep `@theme`; follow the module | Free text: follow the module, refactoring accepted |
| Shared components | Base UI; shadcn; plain HTML | Base UI |
| Component tests | Storybook; Vitest browser mode | Storybook |
| Screenshot comparisons | Components; components and screens; none | Components |
| Screen sizes | Two design sizes; plus tablet | Two |
| Browser to API | Direct; Vercel rewrite | Direct |
| Prod frontend target | Nonprod, prod as its own phase; nothing yet; prod in this phase | Nonprod first, prod as Phase 05.3 |

**Notes:** On the prod question the user asked why it was open when a prod/nonprod split had been decided. The record
(Phase 04.1) is "Nonprod only now. Prod and Flux come later, when the app is to be public."

## Claude's Discretion

Gap detection; how the vehicle-kind toggles behave.

## Deferred Ideas

A pause button on the live view.
