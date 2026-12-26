---
created: 2026-12-26T19:00:00Z
title: Ban `play` from stories, and put every interaction in a test
area: console-client
resolves_phase: 7
files:
  - services/console-client/src
  - docs/adr/tech/0026-component-tests-storybook.md
  - docs/engineering-practices/DESIGN-SYSTEM-RULES.md
---

## Problem

The user (2026-12-26): "we want to ban 'play' from stories; we want all test interactions to go inside tests, stories are
supposed to be plain components that we test."

On 2026-12-26 all 25 story files used `play`. ADR-tech-0026 makes a story the component's example, its test and its axe
scan at once, so this changes that decision.

## Solution

- A story renders a component in one state and holds no `play`. A lint rule refuses it, so that the tool's config is the
  rule.
- Every interaction and assertion moves into a test file that renders the story and drives it. Storybook's portable
  stories (`composeStories`) with Vitest's browser mode is the likely way; check it against the current docs first.
- Keep what the stories give today: both viewports, axe set to fail, real key presses, reduced motion.
- Amend ADR-tech-0026 and the design rules.

It touches the same files as `2026-12-26-split-the-live-page-into-widgets-and-entities.md`, so order the two.
