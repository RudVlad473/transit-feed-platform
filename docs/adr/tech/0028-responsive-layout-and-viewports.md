<!-- markdownlint-disable MD013 -->

# One breakpoint at 72rem, the phone's arrangement below it, and every component checked at two sizes

Status: accepted 2026-12-26. Phase 6 decisions D-04 and D-13, made by the user on 2026-12-17; the breakpoint is the run's of 2026-12-26 (CH-30). The layout is built from plan 06.1-07 on.

## Context

The design has two mocks, `Main.dc.html` at 1440×900 and `Phone.dc.html` at 390×844. The user asked for the phone layout, and chose these two sizes over adding a tablet.

## Considered Options

- **One breakpoint at 72rem (1152 px), the phone's arrangement below it (chosen).** Pros: two arrangements, both drawn by the design. Cons: a tablet gets the phone's, which no mock shows at its width.
- **A third layout for tablets.** Not taken: a layout with no mock, to build and test; no one asked for it.
- **The desktop arrangement at every width, shrinking.** Not taken: D-04 asks for the phone layout, whose controls differ in structure and size from the desktop's.

## Decision

- Below 72rem the page takes the phone's arrangement. One component carries both where only placement differs; where the structure differs it reads the width.
- Every component is checked at 1440×900 and 390×844 (D-13): its stories run in both Vitest projects, and a `shared/ui` story has an image at each. The sizes are written once, in `.storybook/viewports.ts`.

## Consequences

- No size between the two is tested, the breakpoint's neighbourhood included.
- A tablet layout later is a second breakpoint and a third viewport.

Sources:
- `docs/design/ui/history-cursor/Main.dc.html` and `Phone.dc.html` (this repository).
- `.planning/phases/06.1-history-cursor-in-the-console/06.1-CONTEXT.md`, D-04 and D-13; `06.1-07-PLAN.md`, CH-30 (this repository).
