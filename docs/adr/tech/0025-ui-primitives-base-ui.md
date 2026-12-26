<!-- markdownlint-disable MD013 -->

# Build the console's primitives on Base UI, wrapped in `shared/ui`

Status: accepted 2026-12-26. Phase 6 decision D-10, made by the user on 2026-12-17, the package approved by the user on 2026-12-21 (D-21); the wrapper's shape is the run's of 2026-12-26.

## Context

The design needs buttons, a slider, toggles and fields that work by keyboard and by touch. The console had no primitive library, so nothing is migrated.

## Considered Options

- **Base UI (`@base-ui/react` 1.9.0), each part wrapped in `shared/ui` (chosen).** Pros: the behaviour and ARIA come with the part, it has no styles to undo, and the tokens style it. Cons: its newest release, 1.10.0, was 3 days old on 2026-12-21, so 1.9.0 is pinned; each part still needs its wrapper and its variants.
- **shadcn/ui's components copied into the repository.** Not taken: the copied files are this project's to keep up, and they arrive styled with shadcn's own variables, which the closed palette refuses until each is rewritten.
- **Radix UI primitives.** Not taken: the same wrapper work for a second library of the same kind, and the user chose Base UI.
- **Plain HTML with ARIA written here.** Not taken: the slider's and toggle's keyboard and focus behaviour would be written and tested by hand.

## Decision

A primitive is a Base UI part with a `class-variance-authority` variant set in its own file, under `src/shared/ui/<name>/`, its classes merged by `resolveClasses`, exported by `src/shared/ui/index.ts`. Nothing outside `shared/ui` imports `@base-ui/react` by convention; no lint rule holds that yet.

## Consequences

- A part's own behaviour is Base UI's and is not tested here (ADR-tech-0026).
- Leaving it is a change inside `shared/ui`, as long as the wrappers keep their props. A wrapper passes Base UI's props through, so a caller that uses one of Base UI's own props changes too.
- The application root may need `isolation: isolate` so that a part drawn in a portal sits above the map; no primitive with a portal exists yet.

Sources:
- `.planning/phases/06-history-in-the-ui/06-RESEARCH.md`: "Standard Stack" and "Package Legitimacy Audit" (this repository).
- `.planning/phases/06-history-in-the-ui/06-DISCUSSION-LOG.md`, "Shared components" (this repository).
- `.planning/phases/06.1-history-cursor-in-the-console/06.1-01-SUMMARY.md` (this repository).
