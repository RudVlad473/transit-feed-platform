---
created: 2026-12-10
title: Run the boundary event-schemas test's tools in their own pod, as a Phase 4 plan before 04-18
area: testing
---

## Decision

The user chose this on 2026-12-10 over raising the broker and registry memory limits, or leaving the test as is.

## Do

Write a Phase 4 plan once 04-33 to 04-35 are done, and make 04-18 depend on it.

## Evidence

The `boundary` event-schemas case failed 3 of 5 attempts on 2026-12-10, each with exit 137 from its `kubectl exec`
(04-37-SUMMARY.md, deferred-items.md): once the Kafka broker was OOMKilled at 1 GiB, twice the schema registry was
restarted by its liveness probe.

That the test's second JVM inside the registry container causes the restarts is a guess, not shown. A separate pod
may not stop the broker's OOM.

## Closed 2026-12-10 (moved into plan 04-38)

Superseded the same day: the user decided that a service's internals are tested by that service, not from the browser tests (EP-16), so no pod is built and the rewritten `04-38-PLAN.md` removes the Kafka reads instead.

Plan `04-38-PLAN.md` of Phase 4 holds this decision and evidence, and 04-18 depends on it. The work itself is not done
until 04-38 has run. The plan also records what was read about the guess while planning: both containers reached their
memory limits while a tool ran in them.
