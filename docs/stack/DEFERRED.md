# Deferred

Decisions that cannot be made yet. Each line opens with its `docs/stack/TRIAGE.md` id and names the event that reopens it.

- C-040 Cloud footprint, infrastructure as code, keyless CI and the cloud warehouse run — starting a cloud account starts a 30-day credit clock. Trigger: Release 2 runs end to end on the local cluster.
- C-041 GitOps delivery of the manifests — a good-to-have tier item with no consumer yet. Trigger: Release 1 passes its acceptance test.
- C-042 Public hosting, ingress and TLS for a hosted URL — decided in phase 5 for nonprod: Traefik in the cluster with IngressRoute objects and its own ACME (`docs/adr/tech/0020-public-front-traefik.md`). What stays open is the hosting of a prod environment. Trigger: a prod environment is added (C-041).
- C-043 Path reconciliation job (Live path against Historical path) — needs both paths. Trigger: the Historical path writes its first aggregate.
- C-044 History upkeep: compaction and snapshot expiry — needs the history store, and the chosen store may maintain tables itself. Trigger: the history store holds its first day of data.
- C-045 Alerting, bunching and the alert delivery channel — outside the first release and not in the language yet. Trigger: Release 1 passes its acceptance test and the alert terms are defined in `CONTEXT.md`.

One document defect found at the ingest (pipeline step 10). It is not a decision and has no `docs/stack/TRIAGE.md` id.

- `PROTOTYPE.md` is cited by `docs/stack/TRIAGE.md`, `docs/stack/CONVENTIONS.md` and `docs/adr/tech/0001-event-log-kafka.md`, but the file is `docs/architecture/hsl-event-platform-prototype.md`. Trigger: the reconciliation of the older docs with `CONTEXT.md` (open item 5): repoint the citations or rename the file.
