---
status: testing
phase: 01-thin-path
source: [01-VERIFICATION.md]
started: 2026-11-27T22:50:00Z
updated: 2026-12-03T00:00:00Z
---

## Current Test

number: 6
name: Decide whether the VER-05 negative-to-positive test ratio of the console layers is acceptable for Phase 1
expected: |
  See tests 6 and 7 below.
awaiting: user response

## Tests

### 1. Open the console page in a normal browser against the one-command cluster
expected: See "Current Test" above; full wording in 01-VERIFICATION.md `human_verification`.
result: pass
reported: "approved, no stutter", then chose to record it for this check (2026-12-03)
seen_on: 2026-12-03, the cluster deployed after batch 261202-so4
previous: issue (2026-11-29, HEAD 4ebf86d): "the styling is still different from what i'd expect from tripslayer - https://deck.gl/examples/trips-layer 1) the vehicle pointer style is different, heads are too big, tail is delayed and doesnt follow the vehicle pointer exactly 2) i feel like our prediction mechanism is a bit off the mark, the pointer feel jerky 3) original map feels a lot smoother, the buildings look sharper and less laggy. when we zoom out of our map, it feels like laggy. i want the style to replicate the example in trips layer exactly, not us inventing our own style"
earlier: issue (2026-11-28) on the light liberty style and once-a-second jumps; plan 01-20 answered it with the client-side darkening and dead reckoning this report rejects.

### 2. Cold-start the cluster once with `fish scripts/cluster/up_cluster.fish`
expected: Exit 0; six pods 1/1 Running (console-server, hfp-feed-ingest, hsl-dual-0, hsl-entity-operator, schema-registry, strimzi-cluster-operator); the script ends with `console: http://127.0.0.1:18473`; the health endpoint answers. Verified by the verifier only from SUMMARY claims (five cold starts, 381 s to 552 s), not re-run.
result: pass
seen_on: 2026-12-03, HEAD 15ad7e3, run by Claude after `k3d cluster delete hsl` (the user's choice)
evidence: "exit 0, `up in 725 s`, last line `console: http://127.0.0.1:18473`, /readyz 200; 8 pods 1/1 Running (the six listed plus prometheus-0 and fluent-bit from Phase 01.1); strimzi-cluster-operator restarted 3 times during the start. Docker's image and layer cache was kept, so this is not a bare host."

### 3. Set `git config core.hooksPath .githooks`, or record that the hook is deliberately left off
expected: A commit touching code runs `fish scripts/checks/gate.fish --fast` before it lands; a commit touching only `.planning/` skips it.
result: pass
decision: "2026-12-03, user: the hook is deliberately left off (`core.hooksPath` stays unset). `gate.fish --fast` passed at 15ad7e3 and took 311 s at load about 9.6; that wait on every code commit is the reason. Checks run by hand and in CI."

### 4. Run `/gsd-secure-phase 1`, or record why it is waived
expected: A 01-SECURITY.md verifying the T-01-* threat mitigations, with no open finding at or above `security_block_on: high`.
result: pass
evidence: "01-SECURITY.md frontmatter read 2026-12-03: status verified, threats_open 0, block_on high. Its audit dates from 2026-11-27 and 2026-11-28; code changed after that was not re-audited."

### 5. Accept or reject the SPIKE-02 deviations
expected: A recorded decision that partitions=1 and retention 2 days stand on a judgment, not on a measured pick (no partition count held lag under 10 s at 1.5x the rate; recording was 14:55-15:55 Helsinki, not 08:00; 6 of 12 cells ran).
result: pass
decision: "2026-12-03, user: accepted as final. partitions=1 and retention 2 days stand on a judgment; not re-examined unless a problem shows. Override recorded in 01-VERIFICATION.md."

### 6. Decide whether the VER-05 negative-to-positive test ratio of the console layers is acceptable for Phase 1
expected: Either an accepted note that about 3:1 is held for ingest and the check scripts and is under that for console-server and console-client, or added tests.
result: pass
decision: "2026-12-03, user: accepted for Phase 1 (answered together with test 7, which supersedes this wording). The ratio was not recounted; 01-VALIDATION.md is the source."

### 7. Decide whether the remaining VER-05 gap is acceptable for Phase 1: an undeserializable Kafka record is skipped and the next record still arrives (VALIDATION G1)
expected: Either an accepted note that this stays untested in Phase 1, or a poison-pill case added to tests/e2e (produce foreign bytes, then a valid record, assert the valid one arrives), or a seam in VehiclePositionConsumer. Supersedes the VER-05 wording of test 6; test 4 is satisfied by 01-SECURITY.md (status verified, threats_open 0) per the 2026-11-28 re-verification.
result: pass
decision: "2026-12-03, user: gap accepted for Phase 1; covered in Phase 2 by a console-server integration test (ROADMAP Phase 2, VER-12). Untested until then."

### 8. SERVE-10, the view of the trails: watch the map for a minute in a normal browser on a machine with a real GPU
expected: The map is tilted over extruded 3D buildings at zoom 14, each vehicle dot has a trail behind it that tapers from a dark head to a faint tail and follows the streets, and the trails keep moving. Fading, trail geometry and the dot at the head are not asserted by any test (01-VERIFICATION.md, `PRESENT_BEHAVIOR_UNVERIFIED`). Test 4 is satisfied by 01-SECURITY.md (verified, `threats_open: 0`, re-run 2026-11-28 for T-01-46 to T-01-50).
result: pass
reported: "approved, no stutter", then chose to record it for this check (2026-12-03)
seen_on: 2026-12-03, the cluster deployed after batch 261202-so4
previous: issue (2026-11-29, HEAD 4ebf86d): "i feel like our prediction mechanism is a bit off the mark, the pointer feel jerky"
earlier: issue (2026-11-28), dots jumping once a second and unbounded history; plan 01-20 answered it with dead reckoning and eviction.

## Summary

total: 8
passed: 8
issues: 0
pending: 0
skipped: 0
blocked: 0

## Gaps

- gap_id: G-01-1
  truth: "The console looks like deck.gl's trips example (https://deck.gl/examples/trips-layer), copied rather than restyled: its basemap, its lit 3D buildings, its trail styling and no separate head marker, and the map pans and zooms as smoothly as the example"
  status: resolved
  reason: "User reported: the styling is still different from the trips example; heads too big, tail delayed and not following the pointer; the example is smoother, its buildings sharper and less laggy, and zooming out of ours lags. Replicate the example exactly, not our own style."
  severity: major
  test: 1
  root_cause: |
    Read against the example's source (github.com/visgl/deck.gl examples/website/trips/app.tsx, fetched 2026-11-29):
    1. Basemap: the example sets mapStyle 'https://tiles.openfreemap.org/styles/dark', the same provider as ours. We fetch the liberty style and repaint it with an invented palette (darkBasemap.ts, useBasemapStyle.ts, BASEMAP in constants.ts).
    2. Buildings: the example draws them as a deck.gl PolygonLayer (extruded, opacity 0.5, fill [74,80,87], material ambient 0.1 / diffuse 0.6 / shininess 32 / specular [60,64,70]) lit by a LightingEffect (AmbientLight intensity 1, PointLight intensity 2 at 8000 m). Ours are the liberty style's MapLibre fill-extrusion, darkened. The OpenFreeMap dark style has flat buildings only (layer `building`, type fill, checked 2026-11-29), so a copy needs the buildings drawn by deck.gl from building footprints with heights (the example's data is Manhattan only).
    3. Trails: the example uses opacity 0.3, widthMinPixels 2, rounded, trailLength 180, colours [253,128,93] and [23,184,190] picked by a two-valued attribute (vendor), shadowEnabled false. Ours: opacity 0.6, 3 px, 120 s, one colour.
    4. Head marker: the example has none; the bright end of the trail is the vehicle. Ours adds a ScatterplotLayer dot (6 px radius, ring when stopped), which is the "heads too big".
    5. Tail lag: the dot is dead-reckoned up to 1.5 s past the newest report (deadReckoning.ts, drawnVehicles.ts), while the trail's playhead is the newest event time plus wall-clock time since the snapshot (trailPlayhead.ts) and the path ends at the newest report, so dot and trail head separate.
    6. Lag: VehicleMap.tsx runs MapLibreOverlay with interleaved: true and calls setProps every 33 ms, so MapLibre repaints the whole map, its fill-extrusion buildings included, on every animation frame. The example makes DeckGL the root with react-map-gl's Map as a non-interleaved child, so the basemap repaints only when the view changes. This is ADR-tech-0010's unwind trigger ("frame rate too low in interleaved mode").
  artifacts:
    - path: "services/console-client/src/map/VehicleMap.tsx"
      issue: "interleaved overlay redrawn every frame; ScatterplotLayer head dots; trail props differ from the example"
    - path: "services/console-client/src/map/darkBasemap.ts"
      issue: "invented dark palette over liberty instead of the example's OpenFreeMap dark style"
    - path: "services/console-client/src/map/useBasemapStyle.ts"
      issue: "fetches and rewrites the style; the example hands the style URL to the map"
    - path: "services/console-client/src/constants.ts"
      issue: "TRAIL, VEHICLE, STOPPED and BASEMAP values differ from the example"
  missing:
    - "Map style URL is OpenFreeMap's dark style as the example; delete the client-side darkening (darkBasemap.ts, useBasemapStyle.ts, their tests, the liberty fixture, BASEMAP) and every doc line naming it"
    - "3D buildings drawn by deck.gl with the example's PolygonLayer props, material and LightingEffect, from building footprints with heights for Helsinki: user decision 2026-11-29, deck.gl reads OpenFreeMap's own vector tiles (building layer, render_height; confirm the field from a real tile before building on it)"
    - "TripsLayer with the example's props; user decision 2026-11-29: colour by mode, tram, metro, train and ferry [253,128,93], bus [23,184,190]"
    - "No head marker layer"
    - "DeckGL as the root with a non-interleaved Map, as the example; ADR-tech-0010 and 0011 updated"
  debug_session: ""

- gap_id: G-01-8
  truth: "Each vehicle moves smoothly along its trail with its head exactly at the trail's end, with no jumps or corrections"
  status: resolved
  reason: "User reported: our prediction mechanism is a bit off the mark, the pointer feels jerky; the tail is delayed and does not follow the pointer"
  severity: major
  test: 8
  root_cause: |
    The example has no prediction: it plays recorded paths with known timestamps, and TripsLayer interpolates between them on the GPU. We extrapolate each vehicle up to 1.5 s past its newest report and ease 400 ms toward each new report (deadReckoning.ts, drawnVehicles.ts, the motion map in vehicleStore.ts), so every report that disagrees with the guess shows as a correction. The live counterpart of the example is a playhead held a fixed delay behind the newest report time, so TripsLayer only ever interpolates between real reports. The cost is that the map runs that delay behind the table.
  artifacts:
    - path: "services/console-client/src/map/deadReckoning.ts"
      issue: "extrapolation past the newest report"
    - path: "services/console-client/src/map/drawnVehicles.ts"
      issue: "draws the extrapolated dots"
    - path: "services/console-client/src/map/trailPlayhead.ts"
      issue: "playhead runs at the newest event time plus wall clock, with no buffer behind it"
  missing:
    - "Playhead = newest report time minus a fixed delay that covers the report interval plus the 1 s snapshot cadence (user decision 2026-11-29: 3 s)"
    - "Delete dead reckoning, drawnVehicles and the motion map with their tests, if nothing else reads them"
  debug_session: ""
