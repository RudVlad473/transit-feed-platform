## Deferred Items

- Editor files are untracked and not ignored: `.project`, `.settings/`, and `services/console-server/{.classpath,.factorypath,.project,.settings/,bin/}`
  status: resolved (2026-12-13, ignored in `.gitignore`)
  **What:** found by plan 05-03. They clutter `git status`, and the `review-comments` diff scan stops on them because they have no bucket, so comments had to be graded by hand. A `.gitignore` entry would settle it.
- `mise run gate:remote-images` fails on four images that plan 05-05 did not touch: Schema Registry 8.4.1 (8 HIGH), Strimzi Kafka 1.3.1 (10 HIGH, plus 1 in its Kafka exporter), Strimzi operator 1.3.1 (10 HIGH), Fluent Bit 5.2.1 (1 HIGH)
  status: open
  **What:** found by plan 05-05 on 2026-12-14. The ids in that run: CVE-2026-107494, -116591, -124709, -124851, -136270, -82049. All have a fix listed. The Flipt image has no finding left. Each needs a pin bump (a new approval) or an accepted entry, which is the user's call. The scheduled scan workflow would fail on the same findings.
- Two texts still speak of the Drills, which were descoped: the Trust bullet of `docs/architecture/HIGH-LEVEL-ARCHITECTURE.md` (a fault button, rate-limited Drill commands) and `DRILL-03` in `.planning/REQUIREMENTS.md` (the Bucket4j filter)
  status: open
  **What:** found by plan 05-18 while amending `ADR-tech-0016`. Left alone: both are about the Drills, not about this phase.
- `hfp-feed-ingest` failed its liveness probe and restarted after a burst of reports stopped
  status: open
  **What:** found by plan 05-09 on 2026-12-14. A 60 s publish of 72,000 reports to the test broker ended at about 15:12:55 UTC, all recorded; at 15:15:35 the container was killed on a liveness 503 (exit 0). Suspected, not reproduced: `_produce` in `adapters/outbound/event_log.py` polls for delivery reports only right after a produce, so the last message of a burst can stay "undelivered" for over the 120 s limit, which the idle rule of test mode does not switch off.
- The unused staging storage file `/data/acme-staging.json` is still on the claim `traefik-acme`
  status: open
  **What:** left by plan 05-18. Traefik reads `/data/acme.json` now. The `rm` in the pod was stopped by the machine's deletion guard and was not retried.
- The live query stops at start when the raw subject's latest version has a field the Clean subject's lacks
  status: open
  **What:** found by plan 05-10 on 2026-12-14, in existing code. An integration run that registered an added optional field on the raw subject only ended with `IncompatibleSchemaException: Cannot find field 'added_later' in Avro schema`, and the processor container exited. The cluster start registers both subjects together, so this needs one of the two registered alone.
- The live query once failed its first batch with "Python worker failed to connect back" in an integration run with the history catalog set
  status: open
  **What:** seen by plan 05-10 on 2026-12-14, in the first run with the first archive query; the same image passed on the next run, and no later run showed it. Cause unknown. Table creation runs beside that first batch, on a host with 4 CPUs.
- An archive start or topic id check that hangs holds the main loop
  status: open
  **What:** left by plan 05-11. `handle_archive` runs on the thread that waits for the live query, so while a history store, registry or Kafka that accepts connections but does not answer holds a call, SIGTERM and the live query's own end are acted on only after it returns. Liveness does not wait: the listener marks a dead live query on its own thread. Only a stopped store (refused at once) was run.
- The archive checkpoints of earlier topic ids stay on the claim
  status: open
  **What:** left by plan 05-11. Each wipe of Kafka adds one directory per topic under `<table>/`, and nothing removes them. `topic_recreated` is read from them only at the first start on a new id.
