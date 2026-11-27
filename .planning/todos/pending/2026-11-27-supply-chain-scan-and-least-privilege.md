---
created: 2026-11-27
source: user, during plan 01-16 execution
status: pending
---

# Supply-chain scanning and least-privilege runtime users

User ask: set up Trivy and OSV-Scanner "at some point", and manage Kubernetes and Docker
users intelligently under the least-privilege principle.

Scope to settle when this is planned:

- Trivy: image scan and Kubernetes manifest misconfiguration scan (`trivy config deploy/`), as a gate and CI step.
- OSV-Scanner: lockfile scan (uv.lock, pnpm lockfile, Gradle dependency locks).
- Docker: every service image runs as a non-root numeric user, with no build tools in the final stage.
- Kubernetes: per-service ServiceAccount (`automountServiceAccountToken: false` unless needed), pod and container `securityContext` (`runAsNonRoot`, `readOnlyRootFilesystem`, `allowPrivilegeEscalation: false`, `capabilities.drop: [ALL]`, `seccompProfile: RuntimeDefault`), no cluster-admin bindings, namespace-scoped RBAC.
- Existing baseline: `deploy/base/schema-registry/deployment.yaml` sets `runAsNonRoot`; the other workloads have not been audited.
- Constitution sections 2, 3, 6 and the naming table need the new tooling recorded (`rushmore update`).

Open: whether it lands in Phase 01 (the hfp-feed-ingest and console-server manifests are being written in plan 01-16 now) or in a later hardening phase.
