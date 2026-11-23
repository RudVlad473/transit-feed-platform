# Deferred

Decisions that cannot be made yet. Each line opens with its `TRIAGE.md` id and names the event that reopens it.

- C-040 Cloud footprint, infrastructure as code, keyless CI and the cloud warehouse run — starting a cloud account starts a 30-day credit clock. Trigger: Release 2 runs end to end on the local cluster.
- C-041 GitOps delivery of the manifests — a good-to-have tier item with no consumer yet. Trigger: Release 1 passes its acceptance test.
- C-042 Public hosting, ingress and TLS for a hosted URL — no hosted URL constraint exists. Note that the Kubernetes project now recommends Gateway over Ingress (Ingress API frozen, kubernetes.io, read 2026-11-23). Trigger: a hosted URL is wanted.
- C-043 Path reconciliation job (Live path against Historical path) — needs both paths. Trigger: the Historical path writes its first aggregate.
- C-044 History upkeep: compaction and snapshot expiry — needs the history store, and the chosen store may maintain tables itself. Trigger: the history store holds its first day of data.
- C-045 Alerting, bunching and the alert delivery channel — outside the first release and not in the language yet. Trigger: Release 1 passes its acceptance test and the alert terms are defined in `CONTEXT.md`.
- C-046 Spec-to-code adapters and the mutation check for `docs/spec/*.qnt` — recorded from the pipeline's step 7 and added to `TRIAGE.md` as C-046 at the stack walkthrough. Trigger: the first phase that implements a specified component, if the project decides to check code against its specs.
