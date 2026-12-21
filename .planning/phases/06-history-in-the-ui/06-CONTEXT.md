# Phase 6: History in the UI - Context

**Gathered:** 2026-12-17
**Status:** Ready for planning, after Phase 05.3

<domain>
## Phase Boundary

Phase 6 in `.planning/ROADMAP.md`: a time cursor over the last 7 days of history, past halt rings on trails, the
"Tactical map" 2D view, and the console frontend on Vercel. Added in this discussion, beyond the roadmap criteria:
the phone layout, "Hide interface", the full "gap in the recording" screen and vehicle-kind toggles. The frontend
follows `frontend-module.md`.

</domain>

<decisions>
## Implementation Decisions

### What a past moment shows
- **D-01:** A past view is a frozen picture: vehicles stand where they were, with trails and halt rings behind them,
  and it changes only when the cursor moves. No playback (design variant B) and no pause button on the live view.
- **D-02:** A past view applies the live cleaning rules, including the drop of reports ingested over 180 s after
  their Event time.
- **D-03:** Test-feed rows are shown as if they were live: no label and no filtering by feed source (user: "since we
  are never going to run into this problem in prod it shouldnt matter"). Replaces the purpose of Phase 5 D-07; the
  rows keep their source mark.

### Design scope
D-04, D-05, D-07 to D-13 and D-16 moved to `06.1-CONTEXT.md`, D-14 and D-15 to `06.2-CONTEXT.md` (D-23).

- **D-06:** A moment with no recorded data shows the design's full gap screen, with the last data time and the time
  data resumes. The server has to work out where the gaps are.

### Decided while planning (user, 2026-12-21; these override `06-RESEARCH.md` where they differ)
- **D-17:** The newest moments, not yet in the lake, are served from the live side: `console-server`'s in-memory
  buffer of **cleaned** positions is kept longer (about 270 s instead of 180 s) and answers them; older moments come
  from the lake, switching at one time boundary. Not the raw topic, no second cleaning, no new Kafka reader. The plan
  covers the minutes after a `console-server` restart, while the buffer refills. This replaces research's
  "jump to the newest recorded moment".
- **D-18:** The history reader lives in the `refinement-processor` service (same code and image, the pure `decide`
  rule) as its own Deployment, without Spark. It skips unreadable records as the live path does, and a test holds
  the two paths together.
- **D-19:** The history endpoint is written with FastAPI (user).
- **D-20:** History comes from the lake; no cleaned history is stored (the 2026-12-12 decision stands).
- **D-21:** The new packages in `06-RESEARCH.md` "Standard Stack" are approved, each pinned to a release at least 7
  days old.

- **D-22:** `fastapi` 0.168.0, `uvicorn` 0.56.0 and `httpx` 0.29.0 (FastAPI's test client) are approved.
- **D-23:** The phase is split in three. **Phase 6** (history read path): PLAN-01, PLAN-05, the server side of
  D-02, D-03, D-06, D-17 to D-20 and of past halts, and both refactor todos (processor simplification; the
  nested-type ban stays in). **Phase 06.1** (cursor in the console): PLAN-02, D-01, D-04, D-05, D-07 to D-13, D-16
  and the four UI todos. **Phase 06.2** (Vercel): D-14, D-15. The D-21 packages go with the phase that uses them.

### Claude's Discretion
- How the server finds gaps, and what counts as one.
- How vehicle-kind toggles behave, including whether the choice survives a reload.

### Folded Todos
- `2026-12-10-add-a-tactical-map-button.md` (criterion 6).
- `2026-12-12-catch-an-unexpected-basemap-error.md`.
- `2026-12-12-say-what-the-latency-meter-includes.md`.
- `2026-12-12-simplify-the-refinement-processor-within-hexagonal.md`.
- `2026-12-12-ban-nested-java-types-in-tests-and-nested-python-functions.md`.
- `2026-12-07-add-toggles-to-show-or-hide-vehicle-kinds-on-the-map.md` (user's choice; the design has no toggles).

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Scope
- `.planning/ROADMAP.md` (Phase 6 and Phase 05.3), `.planning/REQUIREMENTS.md` (PLAN-01, PLAN-02, PLAN-05)
- `.planning/phases/05-history-capture/05-CONTEXT.md`
- the folded todos in `.planning/todos/pending/`

### Design and frontend
- `docs/design/ui/history-cursor/` (`Main.dc.html`, `Phone.dc.html`: variant B, all states)
- `/home/andre/dev/custom-ai-skills/docs/design/spec-driven-development/frontend-module.md`
- `/home/andre/dev/custom-ai-skills/docs/reference/architecture-presets/feature-sliced-design/typescript.md`

### History
- `docs/diagrams/system/position-flow.dfd.md` (the open hand-off), `docs/diagrams/system/ingest-and-cleaning-rules.md`
- `project.toml` (`[trail]`, `[cleaning]`, `[history]`, `[halt]`)

### Engineering rules
- `docs/engineering-practices/CONSTITUTION.md`, `docs/engineering-practices/ENGINEERING_PREFERENCES.md`

</canonical_refs>

<code_context>
## Existing Code Insights

- `services/console-client/src/app/styles.css` holds the `@theme` values by hand; D-07 moves them to token sources.
- Tailwind, `eslint-plugin-tailwindcss`, `prettier-plugin-tailwindcss` and Steiger are installed. No `shared/ui`
  folder, `DESIGN-SYSTEM-RULES.md`, Storybook or screenshot comparison was found.
- Vitest 5.1.1 is in the client; `@storybook/addon-vitest` 11.0.7 accepts Vitest 5 (npm, 2026-12-17).
- `tests/browser` has axe scans and one 390×844 case.
- `services/refinement-processor/.../create_history_tables.sql`: history rows carry `feed_source`.
- `deploy/overlays/nonprod/4-front/middleware.yaml`: the rate limit is in Traefik (average 10, burst 40).
- Vercel docs: a proxied rewrite has a 120 s timeout (the reason for D-14; not tested against the stream).

</code_context>

<specifics>
## Specific Ideas

The cursor works like a position on a video: scrub backward, scrub forward, return to now.

</specifics>

<deferred>
## Deferred Ideas

- A pause button on the live view: not taken (D-01). Stepping into the past stops the motion, which covers the todo
  `2026-12-10-add-a-pause-control-for-the-moving-trails.md` only partly; it stays pending.

### Reviewed Todos (not folded)
- Loading screen and map detail level: offered, not taken.
- The other matches (3D buildings, no-GPU testing, processor restart, cluster and ingest items): not offered.

</deferred>

---

*Phase: 6-History in the UI*
*Context gathered: 2026-12-17*
