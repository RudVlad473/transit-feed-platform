<!-- markdownlint-disable MD013 -->

# Test the console's components through their Storybook stories, in a real browser

Status: accepted 2026-12-26. Phase 6 decision D-11, made by the user on 2026-12-17, the packages approved by the user on 2026-12-21 (D-21); the details are the run's of 2026-12-26. It replaces `docs/stack/DEFAULTS.md` C-027 for components.

## Context

The console's tests ran in jsdom, which lays nothing out and draws nothing, so a component's size, colour and focus could not be asserted. C-027 had named the runner with Testing Library for component tests.

## Considered Options

- **Stories run by Storybook 11.0.7's Vitest add-on in Chromium, with its accessibility add-on (chosen).** Pros: one story is the component's example, its test and its axe scan, at both viewports, in the layout engine the visitor has. Cons: a browser download in CI, four more packages, and a slower suite than jsdom.
- **jsdom with Testing Library (C-027).** Not taken for components: no layout, no computed style from the built stylesheet and no contrast check, so what this phase changes could not fail a test. It stays for hooks.
- **Vitest's browser mode without Storybook.** Not taken: the same browser, but no page to look at a component on, and each test sets up what a story already holds.

## Decision

| Code | Tested by |
| --- | --- |
| Logic with no screen: stores, parsing, clocks, the playhead | Vitest in jsdom (project `unit`), with Testing Library's `renderHook` for a hook |
| A component | its stories, in the projects `storybook-desktop` (1440×900) and `storybook-phone` (390×844), with axe set to fail |
| The look of a `shared/ui` component | a screenshot comparison (ADR-tech-0027) |
| The page with its server | the browser specs of `tests/browser`, against nonprod |

Deliberately not tested:

- The frame loop's drawing: what deck.gl paints on the canvas. The layers' construction has unit tests, the browser specs watch the page, and frame times are measured by hand.
- A primitive's third-party behaviour, such as Base UI's keyboard handling. A story tests what this project adds.

A story uses no spy (`EP-01`): a handler with no effect on the screen is tried through a small stateful story.

## Consequences

- `pnpm run test` runs every project, so the gate and CI hold the stories; `vitest` 5.1.1, `@vitest/browser-playwright` 5.1.1 and `playwright` 1.65.1 move together.
- The unit tests of components that predate this stay until their component is rewritten.
- Leaving it: the stories' `play` functions are Testing Library calls, so they move to another runner with their setup rewritten.

Sources:
- `.planning/phases/06-history-in-the-ui/06-RESEARCH.md`: "Standard Stack" and "Frontend module" (this repository).
- `.planning/phases/06-history-in-the-ui/06-DISCUSSION-LOG.md`, "Component tests" (this repository).
- `.planning/phases/06.1-history-cursor-in-the-console/06.1-01-SUMMARY.md` (this repository).
