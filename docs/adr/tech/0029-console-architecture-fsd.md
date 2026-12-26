<!-- markdownlint-disable MD013 -->

# Lay the console out in Feature-Sliced Design, checked by Steiger

Status: accepted 2026-12-26. Phase 6 decision D-09, made by the user on 2026-12-17: the console stays in Feature-Sliced Design. The record of its alternatives is the run's of 2026-12-26.

## Context

The console was already laid out in Feature-Sliced Design. The redesign adds many components, and the frontend module asks for a one-way import rule held by a linter.

## Considered Options

- **Feature-Sliced Design, checked by Steiger 0.10.0 with `@feature-sliced/steiger-plugin` 0.8.2 (chosen).** Pros: named layers and a public API per slice, with the rules maintained by the methodology. Cons: Steiger is young, and its `insignificant-slice` rule needs an exception for `entities/vehicle`.
- **Layers of this project's own, held by `eslint-plugin-boundaries`.** Not taken: as strict as its configuration, which this project would write and keep, and the existing slices would be moved.
- **Plain feature folders.** Not taken: nothing refuses an import between features, and the existing layout is given up for that.

## Decision

- Layers in use: `app`, `pages`, `entities`, `shared`. A module imports only from layers below its own, a slice never imports another of its layer, and a slice is imported through its `index.ts`.
- `features` and `widgets` stay empty: the console has one page, and a block one page uses lives in that page's slice.
- The gate runs `steiger ./src --fail-on-warnings`.

## Consequences

- Seen to refuse on 2026-12-26: an import from one entity slice into another, and an import from `pages` into `shared` (`fsd/forbidden-imports`).
- A second page that needs a block of the first moves it to `widgets`.
- Leaving it is a change of folders and import paths; no code depends on the methodology.

Sources:
- `~/dev/custom-ai-skills/docs/reference/architecture-presets/feature-sliced-design/typescript.md` (outside this repository).
- `services/console-client/steiger.config.ts` (this repository).
