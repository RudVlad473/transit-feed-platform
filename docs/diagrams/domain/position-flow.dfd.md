# Position flow

How does a position report get from HSL's feed to the user's map, and what holds data on the way?

Rectangles are things outside the platform, rounded boxes do work, cylinders hold things at rest, arrows are data. No protocols, languages or tool names. The boxes are grouped by medallion layer: Bronze holds reports as they arrived, once checked; Silver holds them cleaned once, for the live map and the history cursor alike, and is where the history is drawn, beside the stage that writes and reads it, although what it keeps is uncleaned; Gold would hold computed answers. Gold is left out because no computed analytics exist yet (Delay summaries and heatmaps are out of scope). No cleaned history is stored: it is computed from the raw one when the cursor asks.

```mermaid
---
config:
  layout: elk
---
flowchart TB
  feed["HSL live feed"]
  user["User"]

  serve("Serve console")

  subgraph testonly["Test only"]
    scenario("Publish scenarios<br/>test only")
    testfeed["Test feed<br/>test only"]
  end

  subgraph bronze["Bronze: checked, not cleaned"]
    ingest("Check and write events")
    bad[("Rejected")]
    log[("Event log")]
  end

  subgraph silver["Silver: cleaned once"]
    clean("Clean positions")
    cleanlog[("Clean event log")]
    lake[("History")]
  end

  feed -- "positions" --> ingest
  ingest -- "invalid" --> bad
  ingest -- "valid" --> log

  log --> clean
  clean -- "every position" --> lake
  lake -- "a range" --> clean
  clean --> cleanlog
  cleanlog -- "latest positions" --> serve

  serve -- "range" --> clean
  clean -- "clean positions in the range" --> serve

  serve -- "map" --> user
  user -- "time cursor" --> serve

  scenario -. "scripted positions, test only" .-> testfeed
  testfeed -. "positions, test only" .-> ingest

  classDef testMark stroke-dasharray: 5 5,opacity: 0.6
  class scenario,testfeed testMark
  linkStyle 12,13 stroke-dasharray: 5 5,opacity: 0.6
```

The dashed boxes and arrows exist only while the platform runs in test mode, where the check-and-write step reads the test feed instead of the HSL live feed. A scenario is a scripted set of reports that stands in for the live feed, so a test can say exactly what arrives and what must come out.

One stage cleans the positions (duplicates, impossible jumps), so the live map and the history cursor see the same data. The console never reads the history itself; it asks the cleaning stage for a range. What belongs only to the live view, such as when a silent vehicle leaves the map, is not cleaning and is not drawn here.
