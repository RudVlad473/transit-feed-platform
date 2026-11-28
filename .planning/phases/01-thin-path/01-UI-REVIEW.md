# Phase 01 — UI Review

**Audited:** 2026-11-28
**Baseline:** `01-UI-SPEC.md` (retrospective, records the built page as-is) plus abstract 6-pillar standards where the contract is silent. Each verdict names its source: **[contract]** or **[abstract]**.
**Screenshots:** captured by me against the live console at http://127.0.0.1:18473 (software WebGL, the flags in `tests/browser/playwright.config.ts`): desktop 1440x900, mobile 375x812, tablet 768x1024, plus a desktop first-Tab crop. Files were in `/tmp/ui-review-01/` and are deleted. The single script used one browser at a time.
**Interaction captures:** off (`workflow.ui_interaction_capture` is false). The only interaction I ran was one Tab press (screenshot) and DOM metrics from `page.evaluate`. Hover, pan/zoom and keyboard use of the map are code-derived or not assessed.

Evidence labels: **[shot]** seen in a screenshot or measured in the page by me; **[src]** read in the source; **[summary]** taken from a SUMMARY or the UI-SPEC and not re-verified.

---

## Pillar Scores

| Pillar | Score | Key Finding |
|--------|-------|-------------|
| 1. Copywriting | 3/4 | Plain, accurate, consistent with the contract; the map-error string leaks raw developer reasons, and the error copy is false in the WebGL2-off case |
| 2. Visuals | 2/4 | Clear map-then-table hierarchy and readable first view, but the 12 px dots are ambiguous at a glance, the skip link covers the h1 when focused, and the mobile map is a cropped slice |
| 3. Color | 3/4 | One data blue, one accent blue, white page; honest and contrast-checked text, but the two unrelated blues and an unmeasured data-on-basemap contrast |
| 4. Typography | 2/4 | Two sizes from browser defaults, no declared scale or line height; the 7-column numeric table has no tabular or right alignment |
| 5. Spacing | 2/4 | No scale; page is a fixed one-column with no breakpoints, so 375 px and 768 px both overflow horizontally (815 px document) |
| 6. Experience Design | 2/4 | Loading, empty and config-error states exist; no stream-error, stale, overflow, WebGL2-off or reduced-motion handling, and a 17,000 px unvirtualised table |

**Overall: 14/24**

Scored against a delivered "thin path" with a self-declared minimal UI. A 3 here means "substantially meets what the contract promises", not "polished". Scores of 2 are for defects that are in the contract's own gap list and also for ones it does not list (marked NEW).

---

## Top Priority Fixes

1. **BLOCKER (Experience): no WebGL2 means a blank page, and the contract's own error copy then lies.** [src][summary] There is no error boundary in the tree (`main.tsx`, `App.tsx`); `MapLibreOverlay` throws and the table renders zero rows. The "table below still lists the vehicles" sentence is false in that case. Fix: wrap `VehicleMap` in an error boundary that renders the existing `role="alert"` message, so the table (the accessible alternative) survives. Already owned by SERVE-09, but it is the only defect that makes the page unusable, so it is first. I did not re-run it (no WebGL-off run attempted).
2. **WARNING (Spacing/Experience, NEW as a measured defect): narrow viewports scroll horizontally and the table is unusable.** [shot] At 375 px and at 768 px `scrollWidth` is 815 against `innerWidth` 375 and 768. The 7-column table at `width:100%` has a minimum content width that exceeds the viewport, and the whole document (header, map, table) scrolls sideways; in the mobile screenshot the Latitude column is already cut at the right edge and Longitude, Delay and Event time are off screen. The page is 28,178 px tall at 375 px. The contract lists "no narrow-viewport handling" as unresolved but never measured it. Fix: wrap the table in a `div` with `overflow-x: auto` (tabindex 0, labelled) so the page itself stops overflowing, and add one `@media` rule for smaller map height.
3. **WARNING (Visuals/Experience, NEW): the table is 588 rows and 17,181 px tall on desktop.** [shot] The accessible alternative is reachable only by the skip link, and no row count, filter, sort or cap exists. Fix: cap rows or give the table region a bounded scroll container with a sticky header, and add a visible count in the caption (it would also give the table a "last updated" hook for SERVE-07).
4. **WARNING (Visuals, NEW): skip link covers the h1 when focused.** [shot] The first-Tab crop shows the link box with a 3 px outline sitting over "HSL live vehicles", obscuring the page title. It is absolute-positioned at top 0.5rem over the heading. Fix: reserve space (`position: static` on focus with the header pushed down) or set `z-index` with an offset past the h1; WCAG 2.2 "focus not obscured" is an adjacent concern.
5. **WARNING (Experience): no `prefers-reduced-motion` handling and no pause control for continuously animating trails.** [src][summary] `useAnimationClock` redraws at about 30 fps from load; WCAG 2.2.2 is not assessed in the contract. Fix: a `matchMedia` check that freezes the playhead, plus a pause button.
6. **WARNING (Experience): the event stream has no failure state.** [src][summary] A dropped `EventSource` leaves old rows and dots on screen with nothing to say they are stale (SERVE-06/07 own this, but nothing exists meanwhile).
7. **WARNING (Typography): numeric columns are left-aligned proportional text.** [shot] Latitude, Longitude and Delay have inconsistent digit counts (`60.25651` vs `60.250546`) so the decimals do not line up; add `font-variant-numeric: tabular-nums` and right-align numeric cells.

---

## Detailed Findings

### Pillar 1: Copywriting (3/4)

- Every string matches the contract's table [src]: `HSL live vehicles` (title and h1), `Skip to the vehicle table`, `Live vehicles`, the seven column headers, `unknown` for absent Route or Delay, `No vehicles received yet`. [shot] The desktop screenshot shows the rendered headers and `Live vehicles` caption exactly as declared; the attribution reads `OpenFreeMap © OpenMapTiles Data from OpenStreetMap` in full on all three viewports.
- No generic labels (`Submit`, `OK`, `Click here`) exist; the page has no actions, so there is no CTA to audit [contract].
- `App.tsx:38` shows `{config.reason}` verbatim: strings like `config.json map_style_url must be an https URL` are developer text shown to the visitor [src][contract]. Acceptable for an internal console, but it is not user copy.
- `App.tsx:34` `Loading the map configuration` is a plain paragraph with no live-region role [src]; it is also the same text height as the map region, so the layout is jumpy when the 60vh map replaces it (not captured).
- Column header `Delay (seconds)` carries units but `Latitude`/`Longitude` show no unit and the values are at raw feed precision (5 to 6 decimals, mixed length) [shot]. `Event time` is a raw RFC 3339 UTC string, `2026-11-28T18:56:27.251Z`, with no Helsinki time; the contract records this as deferred (PLAN-02).
- The empty state doubles as the loading state (`VehicleTable.tsx:32-35`), so a visitor cannot tell "loading" from "nothing exists" [src][contract].
- Why not 4: the one error sentence is false in a real failure mode, and there is no copy at all for stream failure, stale feed or basemap failure (contract lists them).

### Pillar 2: Visuals (2/4)

- Focal point and hierarchy are clear on desktop [shot]: bold h1, a large 3D basemap, then the table. The map dominates (60vh), which suits the purpose.
- The basemap is a busy, detailed 3D style; vehicle dots are 12 px flat blue with no stroke [src] and visually merge with blue water, blue POI icons and blue bus-stop symbols in the screenshot [shot] (`Kauppatori`, `Elielinaukio` icons share the same hue family). Dots over water blend. A white 1.5 px stroke would separate them. Contrast against the basemap is explicitly unmeasured in the contract.
- Trails are barely visible at the desktop capture [shot]: at 60 to 120 s of history most vehicles show a dot, a few show short tails. The contract's claim that trails are "faint" is borne out; the human-look item (`01-UAT.md` item 1) is still open.
- No map controls at all [src]: no zoom buttons, no compass, no reset to Helsinki. A visitor who pans away cannot return except by reloading; touch users have only pinch.
- The skip link renders as a boxed link overlapping the h1 when focused [shot] (`desktop-tab.png`). It is visible, which is correct, but it obscures the title.
- Mobile [shot]: the map is a tall narrow crop of the same zoom, showing about a third of the desktop's width; the "Helsinki" label is cut at the right edge. No view-fit logic exists.
- No icons, so no icon-only buttons need aria-labels (checked [src]).
- Why not 3: sub-pixel merge of the data mark with the basemap, no way back to the start view, a focused skip link that hides the heading, and a clipped mobile map.

### Pillar 3: Color (3/4)

- Declared palette is tiny and consistent [src]: `#ffffff`, `#1a1a1a`, `#767676`, accent `#0b3d91`, data `rgb(0, 90, 170)`. Counts in `styles.css`: 1 white, 1 text, 1 border (used on `th, td`), 2 uses of `#0b3d91` (skip link text, focus outline). `rg` finds no Tailwind, no `bg-primary`; hardcoded colours live only in `styles.css` and `VehicleMap.tsx:23`, which is correct for a plain stylesheet [src].
- Contrast figures in the contract were not re-computed by me; they are [contract] only. Visually the black text on white is crisp and the `#767676` table borders are legible [shot].
- Two different blues, `#0b3d91` (interaction) and `#005aaa` (data), are unrelated by design [contract]; in the screenshot the data dots and the blue POI icons add a third. Pick one hue family and name it as a token.
- No 60/30/10 applies; the page is white with a map; the contract itself says so. The accent covers two elements, so there is no overuse.
- Colour carries no data (all vehicles identical), consistent with the Delay-colouring descope [contract]. That leaves the page unable to show on-time versus late visually, which is the headline of a transit console; this is a scope decision, not a defect.
- Why not 4: data mark merges with blue basemap features [shot], and the table has no zebra or hover differentiation across 588 rows, so tracking a row across seven columns relies on the 1 px grid alone [shot].

### Pillar 4: Typography (2/4)

- In effect [src][contract]: 2 sizes (16, 32 px) and 2 weights (400, 700), all browser defaults; `system-ui, sans-serif` is the only declaration. I measured `h1` at 32 px in the page [shot]. The count is within the abstract limit (at most 4 sizes, 2 weights) but only by accident: nothing is declared, so any default change moves every size.
- The h1 is 32 px bold and the next role is 16 px bold in the caption and the column headers. The caption `Live vehicles` has the same weight and size as the column headers and row headers, so the table's title and its headers are indistinguishable [shot]. A scale step for the caption would fix that.
- Row headers `0012/00002` are bold on every one of 588 rows [shot], which makes the first column heavier than the data, hurting scan-ability.
- Numeric values (`60.25651`, `60.250546`, `24.885464`) are in a proportional font with mixed decimal length [shot]; they do not align down the column. No `tabular-nums`.
- No line-height declared (`normal`) [src]; with 0.25rem cell padding the table rows are dense but readable [shot].
- Map labels come from the basemap style (Helvetica/Noto family in the style), a third family and sizes the repo does not control [contract]; the attribution at 12 px is small at 375 px [shot].
- Why 2 and not 3: the contract accepts defaults, but the abstract standard asks for a deliberate hierarchy and the caption/header collision is real.

### Pillar 5: Spacing (2/4)

- Spacing literals are all multiples of 4 px, `0.25rem`, `0.5rem`, `1rem`, `20rem`, `60vh` [src][contract]. That is consistent, but no scale is declared, and the `h1` keeps the default 0.67em margin (about 21 px) [shot: heading sits 16 px from the top with the map beginning at about y=80].
- No media queries, no `max-width`, no breakpoint [src]. Measured [shot, page metrics]: desktop `scrollWidth` 1440 = viewport (fine); mobile 815 vs 375; tablet 815 vs 768. The whole page scrolls horizontally on both smaller viewports, which also means the map region and the header sit in a 375 px window of an 815 px document. The mobile screenshot shows the table cut at the Latitude column.
- At 1440 px the table stretches full width with wide empty cells (the `Event time` column is wider than its content) [shot]; there is no measure or max-width, so row scanning crosses 1400 px.
- Map-to-table gap: the table's `margin: 1rem 0` leaves 16 px between map and the `Live vehicles` caption [shot]; heading to map gap is about 21 px. These are visually adequate but not related by a rule.
- `60vh` plus `min-height:20rem` on mobile gives a 487 px map (60% of 812) that fills most of the first screen; the table starts below the first view with no sign of it except a short caption [shot mobile].
- Why 2: a measured horizontal overflow at both small widths. This is a functional spacing defect; the contract's "no narrow-viewport handling" is accurate but unmeasured.

### Pillar 6: Experience Design (2/4)

State coverage, from the contract's table [contract] and the source [src]:

| State | Built | Evidence |
|-------|-------|----------|
| Config loading | yes | `App.tsx:34` |
| Config error | yes, `role="alert"` | `App.tsx:38` |
| Table empty and "not yet loaded" | one shared row | `VehicleTable.tsx:32` |
| Table populated and partial (`unknown`) | yes | `VehicleTable.tsx:14`; 588 rows in the live page [shot] |
| Stream failed or stale | **no** | `useVehicleStream` has no `onerror` [contract] |
| Basemap or tiles unreachable | **no** | no `onError` on `MapView` [src] |
| WebGL2 unavailable | **page throws, no boundary** | `main.tsx`, `App.tsx` [src][summary]; not re-run by me |
| Overflow (many rows, narrow screen) | **no**, measured | 17,181 px tall at 1440; 28,178 px at 375 [shot] |
| Reduced motion, pause control | **no** | `useAnimationClock` [src] |
| Destructive actions | none exist | n/a |

- Positive: the table is a real semantic table with `caption`, `scope="col"` and `scope="row"`, an id `vehicle-table`, and a working skip link whose focus ring is visible [shot]. That gives keyboard and screen-reader users the same data as the canvas, which is the strongest part of the page.
- No sorting, filtering or search over 588 rows; the order is the store's order [src]. For a console whose job is to inspect vehicles, finding one vehicle means scrolling or browser find [contract].
- No map control, tooltip or click selection [src]: a dot cannot be tied to its table row, and a table row cannot be located on the map. No reset to the home view after panning.
- A 30 fps animation clock re-renders `VehicleMap` every 33 ms [src]; under software WebGL the first screenshot attempt timed out at 30 s on the 588-row page and needed a 150 s ceiling [shot, run observation]. That is a SwiftShader artefact, not a measurement of a real GPU (the contract marks frame rate unmeasured), but it says the page is heavy when no GPU is present.
- Table updates are not announced (not a live region) [contract]; this is deliberate for a 1 Hz feed, since announcing 588 rows would be worse, but there is no throttled summary either.
- No Registry Safety audit applies: no `components.json`, no third-party UI registry [contract].
- Why 2: three real failure states (stream, basemap, WebGL2) are silent; overflow is measured and unhandled; the page leaves the user with no control and no recovery.

---

## Registry Safety

Not applicable: shadcn is not initialised and the contract lists no third-party registry blocks.

## Source of the Verdicts

- Verdicts for Copywriting strings, Color values, Typography sizes and the Spacing literals are checked against **[contract]** and confirmed in **[src]**.
- Findings on horizontal overflow, row count (588 desktop, 585 mobile and tablet), document heights, skip-link overlap, dot-versus-basemap merge, trail visibility and mobile map crop are **[shot]**, new relative to the contract and its "unresolved" rows (which name overflow and narrow viewports but give no numbers).
- WebGL2-off behaviour, stream-error and basemap-error absence, and the contrast values are **[summary]/[contract]/[src]**, not re-run or re-computed by me.
- Not assessed: a screen-reader pass, axe, a human look in a headed browser (`01-UAT.md` item 1), real-GPU frame rate, the map's keyboard operability, and the 0-vehicle state (no way to produce it against the live feed).

## Files Audited

- `/home/andre/dev/transit-feed-platform/services/console-client/src/App.tsx`
- `/home/andre/dev/transit-feed-platform/services/console-client/src/map/VehicleMap.tsx`
- `/home/andre/dev/transit-feed-platform/services/console-client/src/table/VehicleTable.tsx`
- `/home/andre/dev/transit-feed-platform/services/console-client/src/styles.css`
- `/home/andre/dev/transit-feed-platform/services/console-client/index.html`
- `/home/andre/dev/transit-feed-platform/.planning/phases/01-thin-path/01-UI-SPEC.md`
- `/home/andre/dev/transit-feed-platform/.planning/phases/01-thin-path/01-18-SUMMARY.md` (grep of UI evidence lines only; 01-11 and 01-CONTEXT were not read in full)
- `/home/andre/dev/transit-feed-platform/tests/browser/playwright.config.ts`
- Live page at http://127.0.0.1:18473 (three viewports, one Tab press)
