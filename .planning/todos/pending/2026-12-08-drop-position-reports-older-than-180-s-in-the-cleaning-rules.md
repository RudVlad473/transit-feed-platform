---
created: 2026-12-08
title: Drop a position report received more than 180 s after its Event time, in the refinement processor
area: refinement-processor
files:
  - services/refinement-processor/src/refinement_processor/domain/cleaning_rules.py
  - services/refinement-processor/src/refinement_processor/domain/drop_reason.py
  - project.toml
  - docs/diagrams/system/ingest-and-cleaning-rules.md
---

## Problem

No stage drops a report for its age: the processor drops only one that is not newer than the Vehicle's last kept
report. A Vehicle that sends buffered reports oldest first passes that rule. Measured on 2026-12-08 (04-15-SUMMARY):
one Vehicle sent 362 reports in 15 s, up to 5,130 s old, which moved that span's mean Event-to-Ingest lag from 6.3 s
to 93 s and so skews the latency meter. The map never shows a point older than its 180 s trail.

## Solution

User, 2026-12-08: "yes let's add the rule, in the refinement". A cleaning rule: Dropped when Ingest time minus Event
time is over 180 s, with its own drop reason on `position_reports_dropped_total`. The threshold is a setting beside
the other cleaning thresholds. See the test fail before the rule exists. Update the rules diagram and any text that
lists the drop reasons. The raw log keeps the report. Stop events are not cleaned and stay as they are.

Open for the history playback phase, not decided here: playback cleans with the same rules, so it would leave this
late but real track out. Note it where that phase's open questions are kept.

Run it after plan 04-16 and before 04-17.
