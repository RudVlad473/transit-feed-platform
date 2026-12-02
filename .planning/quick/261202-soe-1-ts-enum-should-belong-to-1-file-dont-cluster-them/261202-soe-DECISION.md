# User decision (2026-12-02)

"Don't cluster them" covers the six `as const` objects in
`services/console-client/src/pages/live-vehicles/config/map.ts` (`VIEW`, `BUILDINGS`, `LIGHTING`,
`GROUND`, `BASEMAP`, `TRAIL_STYLE`): split them into one file per object and repoint the importers.

The plan in this directory predates this answer and must be redone to include the split.
