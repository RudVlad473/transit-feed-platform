# Claude Design prompt: live map and history cursor mocks

A prompt for Claude Design to mock the console's one page, live and in the past. Attach a screenshot of the running map with it.

## Prefilled inputs

| Variable | Value used | Source |
|---|---|---|
| {$CURRENT_PAGE} | Header, map, controls, states, colours, exact strings | `services/console-client/src`, `project.toml`, read 2026-12-12 |
| {$HISTORY_FEATURE} | Time cursor, halt rings, flat view; 7 days kept | ROADMAP Phase 6, PLAN-01, PLAN-02, Phase 5 D-02 |
| {$STYLE} | Professional, minimalistic, to the point, not lazy | user request |
| {$VEHICLE_COUNT} | About 1,200 | one 45 s sample of the live feed, 2026-11-30, noted in `project.toml` |

## Prompt

Copy everything below the line.

---

Design mocks for the wrapper around a map: one web page showing a live map of Helsinki public transport (HSL), with a time cursor that moves the same map into the past. Build it as an interactive prototype that I can click through, with each state listed below reachable from a small state switcher that is clearly outside the design.

Do not design, draw or recreate the map itself. It already exists and is rendered separately by deck.gl over a MapLibre basemap: the streets, buildings, vehicle trails, halt rings, camera and map movement are all handled there. Your job is only what sits around it and on top of it: the page layout, the header or overlays, the controls, the legend, the time cursor, the messages and the states. In the mocks, use my screenshot as a flat static background image standing in for the live map. Do not rebuild it in SVG, canvas or CSS, and do not propose changes to how it looks.

The direction is professional, minimalistic and to the point, and also finished. Minimal means few elements, each one considered: a clear type scale, a consistent spacing rhythm, aligned edges, designed empty and error states, visible focus. It does not mean an unstyled map with default browser controls dropped on it.

I am attaching a screenshot of the live map as it runs today. It is your background and the truth for what your controls will sit on. Do not copy its layout, header or controls; those are what you are redesigning.

<who_it_is_for>
A visitor opens one page to see where Helsinki's vehicles are right now, can tell at once whether the data is trustworthy, and can move back in time to see where vehicles were at an earlier moment, much like the position on a video. There is no sign-in, no navigation to other pages and no dashboard.
</who_it_is_for>

<current_page>
The map is the hero. You decide the size and place of its container: you may make it full-bleed and lay everything else over or around it.

What the map draws, as context only, so your legend matches it and your overlays stay readable over it:
- Dark basemap (OpenFreeMap dark style) with no text labels at all: no street names, no place names.
- Tilted camera (pitch 45), opening on central Helsinki at zoom 13. 3D buildings (grey #4A5057, half transparent) appear only from zoom 14, so the opening view has none.
- About 1,200 vehicles. A vehicle has no marker, icon or dot. It is only the fading trail of its last positions, a thin line of 2 to 3 px at low opacity that moves smoothly.
- One exception: a vehicle halted at a passenger stop carries a small ring (about 9 px across, 2 px outline) in its mode colour, shown only while it is halted.

Mode colours, which are fixed and are the only way mode is shown:
- bus #17B8BE
- tram #FD805D
- train #B28DFF
- metro #FF57AA
- ferry #BED646
- other #C8C8D2

Page elements that exist today, with their exact wording:
- Title: "HSL live vehicles".
- Data age: "Last data 1 s ago", counting up if data stops, or "No data yet" before the first message.
- Latency: two averages over the last 60 s, "Event to screen 4.2 s" and "Received to screen 3.8 s". The page must state that both include a 3 s playback delay. A value with nothing to average shows as a dash.
- Trail length slider: label "Trail", 10 to 180 s in steps of 10, default 180 s, with the value shown.
- Legend of the six modes.
- Map attribution, always fully visible and never behind a button: "OpenFreeMap © OpenMapTiles Data from OpenStreetMap © HSL 2026", with the names as links. The last part credits HSL for the vehicle data and is being added now.

States:
- Stale: when no data has arrived for more than 10 s, the page says "Data is stale: the map shows the last positions". It must be impossible to miss without covering much of the map.
- No data yet: the first seconds after opening.
- Map unavailable (no WebGL 2): "The map needs WebGL 2, which this browser does not offer or has turned off. The status line above still reports the data." Attribution stays. Adjust "above" if your layout moves the status.
</current_page>

<history_to_design>
This part is not built yet, so your design is a proposal for it.

- A time cursor moves backward and forward and returns to now. At "now" the map is the live map; anywhere else it shows where vehicles were at that moment.
- Times are Helsinki local time.
- History reaches back at most 7 days. The exact reach is not decided, so the design must work for a shorter one too.
- It must be fully keyboard operable.
- A "Tactical map" button switches the tilted 3D view to a flat 2D view. Design the button and how it shows which view is on; the map does the switching.
- A visitor must never mistake a past view for the live one. Make the difference obvious through the wrapper (the time control, labels, a frame), not by changing the map.
- Design what happens to the data age, latency and stale warning while viewing the past, since they describe the live feed.
- Design two more states: loading a past moment, and a moment for which no data was recorded (a gap in history, or before history begins). The gap must not look like an empty city with no vehicles running.

The cursor's controls are not decided. Show three variants of the time control, for example a plain scrubber, a scrubber with step buttons and a date-time jump, and a timeline with playback. Seven days on one slider makes a few minutes impossible to hit precisely, so each variant has to solve that. Under each variant write two or three lines: how someone reaches "yesterday 08:15", how they return to now, and what it costs.
</history_to_design>

<scope>
Design only what is described above. The product has no vehicle selection, tooltips or detail panel, no search, no route or mode filtering, no stop or route labels, no counts, charts or KPI tiles, no notifications, no account and no settings page. Do not add them, not even as placeholders. If you think one is missing, say so in a note after the design instead of drawing it.

Do not invent product copy, taglines or marketing sections. "Hero page" means the first and only screen is the map.
</scope>

<quality_bar>
- Desktop at 1440 × 900 and a phone at 390 × 844. On the phone the map still dominates and the time control is usable with a thumb.
- Controls read as part of a dark map. Today they are translucent panels #14161C with text #E6E8EE; treat that as a starting point you may improve.
- Text contrast of at least 4.5:1 over the busiest part of the map, visible keyboard focus, and touch targets of at least 44 px on the phone.
- Numbers that change every second use tabular figures so nothing jitters.
- A system font stack or one freely licensed font.
</quality_bar>

Start with the desktop live view and the three time-control variants. Then build out the remaining states and the phone layout around the variant you consider strongest, and say in a few lines why you chose it. If something above is ambiguous and would change the design, ask me before building.
