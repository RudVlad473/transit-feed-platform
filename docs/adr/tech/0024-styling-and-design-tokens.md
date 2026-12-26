<!-- markdownlint-disable MD013 -->

# Style the console with Tailwind CSS 4 over design tokens built by Style Dictionary

Status: accepted 2026-12-26. Phase 6 decision D-07, made by the user on 2026-12-17, the packages approved by the user on 2026-12-21 (D-21); the details are the run's of 2026-12-26.

## Context

The console is restyled to the design in `docs/design/ui/history-cursor/`. Before this, the few `@theme` values of Tailwind were written by hand in one stylesheet, and the colours deck.gl draws with were TypeScript arrays of their own. The frontend module asks for one written place per design value, a closed palette and classes composed, not concatenated.

## Considered Options

- **Tailwind CSS 4.3.5, its theme built from DTCG JSON by Style Dictionary 5.8.0 (chosen).** Pros: a value is written once and reaches both the classes and deck.gl's numbers; the default namespaces can be closed, so a one-off value has no class. Cons: a build step whose output is committed, and every styled component is rewritten.
- **The `@theme` variables written by hand, no token build.** Not taken: no build step, but a colour the map and the page share is written twice and nothing compares the two.
- **CSS Modules.** Not taken: no utility classes to close, so refusing a one-off value needs a second linter (Stylelint) and its rules, and every styled component is rewritten all the same.
- **A CSS-in-JS library.** Not taken: a new runtime dependency and a second styling system beside MapLibre's and Tailwind's, for a page that has one theme.

## Decision

- The token sources are `tokens/*.json`. `pnpm run generate:tokens` builds `src/app/tokens.css` (the `@theme` block) and `src/shared/config/mode-colours.ts`; both are committed and `check_schema_regen.fish` fails when they differ from their sources.
- `src/app/theme-reset.css` closes Tailwind's default namespaces and is imported before the tokens. The spacing scale stays.
- Variants are `class-variance-authority` 0.7.1, conditions `clsx` 2.1.1, merged by `tailwind-merge` 3.7.3, which reads the project's names from the token files.
- `eslint-plugin-tailwindcss` 4.4.0 refuses an arbitrary value and an unknown class, a restricted-syntax rule refuses a hex colour in a string, and `prettier-plugin-tailwindcss` 0.8.1 orders the classes.

## Consequences

- How to add a token: [DESIGN-SYSTEM-RULES.md](../../engineering-practices/DESIGN-SYSTEM-RULES.md).
- Leaving Style Dictionary is cheap: the built CSS is plain `@theme` variables, kept and edited by hand. Leaving Tailwind means rewriting every styled component.
- Not covered by any gate: `rgb()`, `hsl()` and named colours in a string, and colours written as numbers.

Sources:
- `~/dev/custom-ai-skills/docs/design/spec-driven-development/frontend-module.md`, "Styling" (outside this repository).
- `.planning/phases/06-history-in-the-ui/06-RESEARCH.md`: "Standard Stack" and "Frontend module" (this repository).
- `.planning/phases/06.1-history-cursor-in-the-console/06.1-01-SUMMARY.md` (this repository).
