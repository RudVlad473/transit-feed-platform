# User stories

Source: `docs/architecture/hsl-event-platform.md` (sections cited in brackets). Draft for review; step 3 turns
these into `CONTEXT.md` and ADRs and then deletes this file. Not validated with a real planner.

## Network planner (the end user of the console)

- As a network planner, I want a punctuality heatmap of routes by hour and weekday, so that I can see which routes are
  chronically late and when. [2.1]
- As a network planner, I want a route profile showing median delay by stop sequence, so that I can see where along a
  route delay builds up. [2.1]
- As a network planner, I want to see how evenly vehicles are spaced at a stop and how often they bunch, so that I can
  judge whether a route's headway holds. [2.1]
- As a network planner, I want to compare two time ranges of the same route, so that I can check whether a timetable
  change helped. [2.1]
- As a network planner, I want one time-range control that drives every screen, with presets, absolute dates and
  drag-to-zoom, so that I look at the same period everywhere. [2.1]
- As a network planner, I want the console to refuse ranges that are too short or outside recorded data and to grey out
  cells with too little data, so that I never read a conclusion from noise. [2.1]
- As a network planner, I want a map that shows live vehicles coloured by delay (with a "last data N s ago" label) and,
  for a chosen range, the route segments where delay grows most, so that I can see bottlenecks with the evidence. [2.1]
- As a network planner, I want the console to mark the newest, still-changing edge of the range and to say which map
  mode I am in, so that I am not misled by incomplete or mixed data. [2.1, 5.3]
- As a network planner, I want to ask a plain SQL question over the history, such as the least punctual routes on
  weekday mornings, so that I can answer questions the screens do not cover. [2, 12.1]

## Control-room operator (the persona the platform's alerts are modelled on)

- As a control-room operator, I want route delay and bunching alerts raised when a metric stays past a threshold for
  several windows, so that I see a route degrading before complaints arrive. [2, 3]
- As a control-room operator, I want to be told when the picture has holes or is out of date, so that I do not trust a
  map that only looks live. [3, 5.3]

## Platform engineer (runs the pipeline)

- As a platform engineer, I want messages that fail validation sent to a dead-letter topic with the reason, so that one
  bad message cannot stall the pipeline and bad records can be inspected. [2, 6]
- As a platform engineer, I want schema changes checked for compatibility before they reach the stream, so that a
  producer change cannot silently break consumers. [3, 7]
- As a platform engineer, I want a health panel (throughput, consumer lag, dead-letter count, duplicates removed,
  schema versions), so that I see problems before users do. [2, 5.2]
- As a platform engineer, I want to replay a past hour from the raw topic and get identical results, so that I can
  recompute after a bug or outage instead of patching by hand. [2, 3]
- As a platform engineer, I want a killed and restarted processor to resume without double-counting or duplicates, so
  that restarts are safe. [7, 12.1]
- As a platform engineer, I want the whole platform to start from one command and to run on Kubernetes, with scheduled
  idempotent jobs I can backfill by date, so that I can reproduce and operate it. [5.7, 5.8, 12.1]

## Visitor or reviewing engineer

- As a visitor, I want to open one page and see live vehicles beside a pipeline-health panel, so that I can judge the
  work in under a minute. [1]
- As a reviewing engineer, I want to trigger a fault (malformed message, schema change, duplicate burst, consumer
  crash, replay) and watch the platform absorb it, so that I see the failure handling working and not just described. [1, 7]
- As a reviewing engineer, I want those fault buttons isolated from the live data, so that nothing I trigger corrupts
  what other visitors see. [5.1, 7]
- As a reviewing engineer, I want each claim about the project mapped to a part of the repository with a test or
  measurement behind it, so that I can verify it. [1, 8, 11]

## Author (owns the project)

- As the author, I want to deploy a cloud footprint once with a budget alert and teardown, so that I can claim cloud
  experience without a surprise bill. [13]
- As the author, I want to run the same dbt project on a second warehouse and record the differences, so that I can
  claim warehouse portability. [13.3]
