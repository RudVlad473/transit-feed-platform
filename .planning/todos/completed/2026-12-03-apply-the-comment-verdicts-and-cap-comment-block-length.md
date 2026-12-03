---
created: 2026-12-03T00:00:00.000Z
title: Apply the 132 comment review verdicts and cap comment block length
area: quality
severity: minor
files:
  - services/console-server/src/main/java/dev/transitfeed/console/kafka/StageAgeObserver.java
  - services/console-server/src/main/java/dev/transitfeed/console/config/PlatformSettings.java
  - services/console-server/src/main/java/dev/transitfeed/console/stream/VehicleStreamBroadcaster.java
---

## Request

User, 2026-12-03, chose: apply the verdicts and add a line limit for long blocks, with the reasoning over the limit
moved to an ADR or doc. The proposed limit is 8 lines.

## Verdicts

Whole-repository `/review-comments` run of 2026-12-03: 706 comments; 560 keep, 90 rewrite, 40 delete, 14 decision
record, 1 rename-instead, 1 to-TODO. Ledger (not in this repository):
`/home/andre/dev/custom-ai-skills/skills/review-comments/state/transit-feed-platform-5159c2305dee/ledger.jsonl`.
One Sonnet pass, not spot-checked. After applying, run `whole_tree.py verify`.

The three long Java blocks were graded keep (one-way door or observed behaviour), so only the line limit shortens them.

## Limit

A check that a tool runs, not prose. Not chosen yet: whether it lives in the skill's rubric or in Checkstyle, ESLint
and ruff. The skill has no length limit today.

## When

After Phase 2's plans are final, so the edits do not collide with its refactor.
