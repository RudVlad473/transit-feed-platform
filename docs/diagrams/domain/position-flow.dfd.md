# Position flow

How does a position report get from HSL's feed to the user's map, and what holds data on the way?

Rectangles are things outside the platform, rounded boxes do work, cylinders hold things at rest, arrows are data. No protocols, languages or tool names. The boxes are grouped by medallion layer: Bronze holds reports as they arrived, Silver holds them checked and deduplicated, Gold would hold computed answers. Gold is left out because no computed analytics exist yet (Delay summaries and heatmaps are out of scope).

```mermaid
flowchart TB
  feed["HSL live feed"]
  user["User"]

  serve("Serve console")

  subgraph bronze["Bronze: as received"]
    ingest("Check and write events")
    bad[("Rejected")]
    log[("Event log")]
  end

  subgraph silver["Silver: deduplicated"]
    hist("Write history")
    lake[("History")]
  end

  feed -- "positions" --> ingest
  ingest -- "invalid" --> bad
  ingest -- "valid" --> log

  log -- "latest positions" --> serve
  log --> hist
  hist --> lake
  lake -- "positions at a moment" --> serve
  serve -- "map" --> user
  user -- "time cursor" --> serve
```

The live map reads Bronze directly, so a duplicate report does no harm there. The console sits outside the layers because it reads both.
