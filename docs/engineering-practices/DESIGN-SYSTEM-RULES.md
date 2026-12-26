<!-- markdownlint-disable MD013 -->

# Design system rules: console-client

Read this on every UI task. Paths are under `services/console-client/`. Why each tool was chosen: ADR-tech-0024 to 0029 in [`docs/adr/tech/`](../adr/tech/).

## Three imperatives

1. Reuse the primitives of `shared/ui`. A control one of them covers is not written again.
2. Replace the utility classes a generator writes (`bg-gray-900`, `text-lg`, `rounded-[6px]`) with the project's tokens.
3. Check the result 1:1 against the design: [`Main.dc.html`](../design/ui/history-cursor/Main.dc.html) at 1440×900 and [`Phone.dc.html`](../design/ui/history-cursor/Phone.dc.html) at 390×844, in a visible browser window.

## Tokens

- A design value is written once, in `tokens/colour.json`, `typography.json`, `shape.json` or `motion.json` (DTCG).
- To add one: write it there, run `pnpm --dir services/console-client run generate:tokens`, commit the built `src/app/tokens.css` and, for a mode colour, `src/shared/config/mode-colours.ts`. Neither is edited by hand.
- A new namespace whose Tailwind default must stay closed goes in `src/app/theme-reset.css`. A new group of names that are not colours goes in `src/shared/ui/resolve-classes.ts`. Keyframes go in `src/app/styles.css`.
- A layer drawn from numbers (deck.gl) takes `MODE_COLOURS`.

| Job | Token names, as in the classes |
| --- | --- |
| Page and text | `canvas`; `ink`, `ink-strong`, `ink-soft`, `ink-muted`, `ink-faint`, `ink-dim` |
| The past view | `past`, `past-hover`, `past-ink`, `past-text`, `past-dim`, `edge-past`; images `past-vignette`, `past-vignette-narrow` |
| State of the data | `live`, `stale`, `stale-ink`; `notice` (the panel that says the map is unavailable) |
| Controls | `control`, `control-hover`, `control-line`; `glass`, `glass-line`; `cell`, `cell-hover`, `cell-line`, `cell-divider`, `cell-disabled-ink`; `field-line`; `toggle-on-ink`, `toggle-off` |
| Time slider | `track`, `track-fill`, `tick`, `thumb` |
| Panels | `panel`, `panel-line` |
| Modes of the feed | `mode-bus`, `mode-tram`, `mode-train`, `mode-metro`, `mode-ferry`, `mode-other` |
| Type | `font-serif`; `font-normal`, `font-medium`, `font-semibold`; `text-caption`, `text-label`, `text-body`, `text-title`, `text-readout` |
| Shape | `rounded-mark`, `rounded-control`, `rounded-panel`; `backdrop-blur-glass`; `text-shadow-over-map` |
| Images | `bg-gap-screen-hatch`, `bg-gap-mark-hatch`, `bg-status-scrim`, `bg-time-scrim` (each scrim also `-narrow`, for the phone), `bg-loading-sheen` |
| Motion | `animate-pulse`, `animate-breathe`, `animate-sheen`, `animate-skeleton`, `animate-rise` |

The `page-` tokens belong to the page from before the design. Nothing new uses one.

## Primitives

- Import from `@/shared/ui`: `Button` (`variant` `outline`, `glass`, `warm`, `cell`; `size` `regular`, `touch`; `square`), `buttonClasses`, `resolveClasses`.
- A primitive is a Base UI part with a `cva` variant set in its own file, merged by `resolveClasses`.
- A class list is written in `className`, `cva`, `clsx` or `resolveClasses`. The lint reads no other string, so a class built elsewhere is not checked.

## Files and names

- Folders and files are kebab-case, one component to a file. Names otherwise: [the Router](../rushmore/entity-router.md).
- A primitive is `src/shared/ui/<name>/`, with `<name>.tsx`, `<name>-classes.ts` and `<name>.stories.tsx`, exported by `src/shared/ui/index.ts`. A component of a slice sits in the slice's `ui/` with its story beside it.

## Layers (Feature-Sliced Design)

- `app`, `pages`, `widgets`, `features`, `entities`, `shared`. A module imports only from layers below its own, and a slice never imports another slice of its layer.
- A slice is imported through its `index.ts` alone.
- A block that one page uses lives in that page's slice. `widgets` and `features` stay empty until a second page needs a block.

## A component task names, before it starts

1. The element of the mock it implements.
2. The target file, which fixes its layer and slice.
3. The tokens it uses.
4. The primitives it reuses.
5. The story it adds.
6. The test layers it needs (ADR-tech-0026).

## Stories

- A story imports `preview` from `#.storybook/preview`, sets no `viewport` global and asserts what the screen shows.
- A story uses no spy (EP-01). A handler with no effect on the screen is tried through a small stateful story that shows the effect, as `button.stories.tsx` does.
- A new story of `shared/ui` needs its images: `mise run dev:check-screenshots -- --update-snapshots`, then look at each new PNG. A story removed or renamed leaves its images behind in `visual/baselines/`; delete them in the same change.

## Gates

| Holds | Command |
| --- | --- |
| Types | `pnpm --dir services/console-client exec tsc --noEmit` |
| Arbitrary values, unknown classes, hex colours in strings | `pnpm --dir services/console-client run lint` |
| Layers and public APIs | `pnpm --dir services/console-client exec steiger ./src --fail-on-warnings` |
| Class order and format | `pnpm --dir services/console-client run format:check` |
| Built token files | `fish scripts/checks/check_schema_regen.fish` |
| Stories, with axe, at both sizes | `pnpm --dir services/console-client run test` |
| Shared components against their images | `mise run dev:check-screenshots` |
| The page in a browser | `mise run browser:<project>` |

Before a screen is shown to the user, walk [HANDOVER_RUBRIC.md](HANDOVER_RUBRIC.md).
