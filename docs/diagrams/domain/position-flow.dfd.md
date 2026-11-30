# Position flow

How does a position report get from HSL's feed to the user's map, and what holds data on the way?

Rectangles are things outside the platform, rounded boxes do work, cylinders hold things at rest, arrows are data. No protocols, languages or tool names.

```mermaid
flowchart TB
  feed["HSL live feed"]
  user["User"]

  ingest("Check and write events")
  serve("Serve console")

  bad[("Rejected")]
  log[("Event log")]

  subgraph historical["Historical"]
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
