---
phase: 01-thin-path
plan: security-hardening
subsystem: infra
tags: [trivy, osv-scanner, least-privilege, kustomize-component, supply-chain]
base: 5d2384f
completed: 2026-11-27
status: complete, with the open items listed under "Not verified"
---

# Supply-chain scanning and least-privilege hardening Summary

Trivy 0.76.2 and OSV-Scanner 2.7.1 are installed (pinned in `mise.toml`, checksum-verified by mise's aqua backend), run as gate steps and in CI, and every finding they raised on this repository is fixed or accepted with a written reason and an expiry. Every workload now takes its least-privilege security context from one kustomize Component.

## Inventory (counted on base 5d2384f)

- Dockerfiles / first-party images: 3 (`console-client`, `console-server`, `hfp-feed-ingest`). Third-party images in manifests: `confluentinc/cp-schema-registry` (2 references), the Strimzi operator and Kafka images, the k3s image; Testcontainers adds Kafka, registry and Mosquitto images, all digest-pinned (`check_image_digests.py`, 45 references).
- Workloads under `deploy/`: 4 Deployments (`console-server`, `hfp-feed-ingest`, `schema-registry`, vendored `strimzi-cluster-operator`), 1 `Kafka`, 1 `KafkaNodePool`, 1 `KafkaTopic`, 3 overlays (`local-operators`, `local`, `local-services`). The Kafka and entity-operator pods are created by Strimzi at run time. No Role of ours exists: no first-party workload calls the Kubernetes API.
- Lockfiles: 4 (`uv.lock` 50 packages, `services/console-client/pnpm-lock.yaml` 237, `services/console-server/gradle.lockfile` 177, `tests/e2e/gradle.lockfile` 40). No other ecosystem file is tracked.
- CI: 2 workflows (`gate.yml` runs `--full`, `thin-path-e2e.yml` runs `--e2e`) plus the new `supply-chain.yml`. The gate had 15 `--fast` steps and 8 `--full`-only steps; it now has 17 `--fast` steps (`trivy-config`, `service-accounts` added) and `osv-scanner` and `trivy-fs` in `--full`, `trivy-images` in `--e2e`, and a `--scan` mode.
- Tools on the host before: `trivy` and `osv-scanner` were not installed (`mise exec` found neither); both added to `mise.toml`, the repository's way of pinning tools (versions looked up with `mise ls-remote`, both released November 2026).

## Findings, before and after

| Scan | Before | After |
|---|---|---|
| OSV-Scanner, 4 lockfiles | 18 advisories (1 critical, 9 high, 8 medium) in 4 packages | 0 |
| `trivy fs` vulnerabilities HIGH/CRITICAL | 2 (maplibre-gl critical, guava high) | 0 |
| `trivy fs` secrets | 0 | 0 |
| `trivy fs` licences (HIGH/CRITICAL classes) | 6 packages | 0 raised, 6 accepted (5 entries) |
| `trivy image`, `hfp-feed-ingest` | 64 rows / 34 CVEs, 22 rows with a fix | 0 with a fix; 42 rows / 17 CVEs with no fix in Debian (reported, not gated) |
| `trivy image`, `console-server` | 1 (guava), fixable | 0 |
| `trivy image`, `console-client` | 0 | 0 |
| `trivy config` (all severities) | 28 over the unrendered files (deploy 25, Dockerfiles 3) | 0 raised, 15 accepted over the rendered overlays and Dockerfiles |

The "before" misconfiguration number came from scanning the raw files; the gate scans rendered overlays, so the two are not the same population. The 28 included default-namespace findings that rendering removes.

Fixes: maplibre-gl 5.24.1 to 6.4.1 (client tests 69 passed, `vite build` ok; the map was not rendered in a browser); guava 32.0.1-jre to 33.7.2-jre and jackson 2.20.0 to 2.21.7 as Gradle constraints with regenerated lockfiles; `hfp-feed-ingest` base `python:3.13.15` to `3.13.18-slim-bookworm` (new digest), `pip` removed from the runtime stage (six findings were pip's vendored certifi, urllib3, msgpack), `libpam` upgraded to Debian's fixed 1.5.2-6+deb12u3 (the base digest does not hold it yet; remove that layer when a base does).

Unfixed in the ingest image (Debian bookworm, no fixed package): CVE-2023-45853, CVE-2025-69720, CVE-2025-7458, CVE-2026-11822, -11824, -119373, -119374, -119379, -124851, -16742, -41992, -53613, -53615, -54369, -78410, -85091, -9538 (zlib, ncurses, sqlite, util-linux family, libsystemd, libzstd, gzip, libacl, perl-base). They are not in `.trivyignore.yaml`: `trivy.yaml` sets `ignore-unfixed`, so the gate does not fail on them and they reappear in the scan output. A distroless or Debian 13 base would remove most; not tried.

## Accepted-risk entries (`.trivyignore.yaml`, every entry expires 2027-05-27; `osv-scanner.toml` has none)

- KSV-0041, KSV-0048, KSV-0049, KSV-0056 on the rendered `local-operators.yaml`: the vendored Strimzi operator must manage Secrets, pods/StatefulSets, ConfigMaps and Services; its roles are bound by RoleBindings in `hsl-platform`, not cluster-wide.
- KSV-0036 on the operator: it calls the API, so it keeps its token (projected volume of the vendored manifest).
- KSV-0125 on `local-operators.yaml` and `local.yaml`: images from quay.io and docker.io are not in Trivy's trusted-registry list; each carries a sha256 digest, which `check_image_digests.py` enforces.
- KSV-01010 on `local-services.yaml`: false positive, the keys `HEALTH_PORT` and `MQTT_PORT` are port numbers.
- DS-0026 on `**/Dockerfile`: Kubernetes ignores `HEALTHCHECK`; the manifests carry liveness and readiness probes.
- Licences, one entry per package: Checkstyle (LGPL-2.1+), Javassist (LGPL-2.1), Reflections (WTFPL) are Checkstyle-only build tools; `dataflow-errorprone` and `dataflow-nullaway` (GPL-2.0 with Classpath Exception) are annotation processors; `jakarta.annotation-api` (same licence) is shipped in the console-server jar and its Classpath Exception allows that.

## Least privilege

- Images: all three end in `USER 10001:10001` (numeric, no `/etc/passwd` entry needed), so the `useradd`/`groupadd` stanzas were deleted from two Dockerfiles. Final stages: `eclipse-temurin` JRE, `python` slim without pip, `busybox`. No build tool remains in a final stage.
- `deploy/components/hardened-workload/` (3 files, 105 lines): `baseline/baseline.yaml` holds the values once; kustomize `replacements` write them into every `apps` workload and into the `Kafka` resource's `template` (kafka pod and container, init container, entity-operator pod and topic-operator container). The baseline resource is deleted by the parent component, so it is not in the output. Rendered check: `console-server`, `hfp-feed-ingest`, `schema-registry`, the vendored operator and the Strimzi-built `hsl-dual-0`, `hsl-entity-operator` all showed uid 10001, `runAsNonRoot`, RuntimeDefault seccomp, `allowPrivilegeEscalation: false`, `drop: [ALL]`, `readOnlyRootFilesystem: true` in the live cluster.
- Where one component does not reach, stated plainly: (1) a replacement cannot walk an `initContainers` list a workload lacks, and kustomize cannot select on a field's presence, so a workload with init containers carries the annotation `hardening.local/init-containers: "true"` (console-server, schema-registry); forgetting it makes `trivy config` red. (2) `group: apps` does not select `Job` or `CronJob`; none exists. (3) Resource requests and limits cannot be defaulted only where missing (a replacement overwrites), so they stay per workload, enforced by the existing `check_workload_spec.py`. (4) `serviceAccountName` and the four-line ServiceAccount files stay per workload: kustomize has no generator for either.
- Kept per workload, as real differences: schema-registry's two `emptyDir` mounts (`/etc/schema-registry` for the files its start script renders, `/tmp`), console-server's `/tmp` and asset volumes, each workload's resources.
- Per-service ServiceAccounts: 3 new, `automountServiceAccountToken: false` from the baseline. Strimzi creates its own (`hsl-kafka`, `hsl-entity-operator`); both showed `automountServiceAccountToken: false` in the live pods, and the topic operator still reconciled the topic.
- RBAC: no cluster-admin binding exists: the three rendered overlays hold 1 ClusterRoleBinding (`strimzi-cluster-operator-global`) and 4 RoleBindings, none naming `cluster-admin` (read once by hand with `yq`; no gate step asserts it, and Trivy's KSV-0041 and relatives cover the roles, not the binding target). Two vendored ClusterRoleBindings were deleted by patch, `strimzi-cluster-operator-kafka-broker-delegation` (Node reads for rack awareness) and `-kafka-client-delegation`; the platform sets no rack. The one remaining ClusterRoleBinding is the operator's `strimzi-cluster-operator`. The cluster ran to Ready with both deleted; I did not test a Kafka with a `rack`.
- `deploy/k3d/cluster.yaml`: `kubeAPI.hostIP: 127.0.0.1`. After the cold start `docker port k3d-hsl-serverlb` read `6443/tcp -> 127.0.0.1:43697` and `30080/tcp -> 127.0.0.1:18473` (it was `0.0.0.0` before).
- Docker side: the Testcontainers test starts no container with `withPrivileged`, a bind mount or added capabilities (searched `tests/e2e/src`); it runs our two images with their own `USER`. I did not add read-only or `cap-drop` to those test containers. Testcontainers itself needs the Docker socket (Ryuk); not ours to change.

## Gate and CI

- `gate.fish`: `--fast` adds `trivy-config` (renders the three overlays into `build/scan/`, which is gitignored, plus `trivy config services`; every severity) and `service-accounts`; `--full` adds `osv-scanner` (every tracked lockfile of a known ecosystem, taken from `git ls-files`, so a new one needs no edit; none found is a failure) and `trivy-fs`; `--e2e` adds `trivy-images` after `build-images` (one image per `services/*/Dockerfile`, named like `build_images.fish` names it); `--scan` runs the scans and the image build alone.
- `service-accounts` came out of a failure of mine: the first cluster start left `hfp-feed-ingest` and `console-server` without pods because a multi-file `yq -i` merged three kustomizations into the schema-registry one, so two ServiceAccounts were never rendered. Neither kubeconform nor Trivy looks across documents. The step compares every Deployment's `serviceAccountName` with the ServiceAccounts of the same render.
- CI: `gate.yml` and `thin-path-e2e.yml` call the same modes; `supply-chain.yml` runs `--scan` weekly and on demand. No workflow ran on GitHub (no remote). The Trivy DB is downloaded on every run with no cache step, so a rate limit on its registry is untested.

## Verification run

- `gate.fish --fast`: exit 0, 17 steps PASS (after the flips below were restored).
- Cold start `up_cluster.fish` after `k3d cluster delete`: exit 0, 412 s (01-16 recorded 381 s). All six pods Running; `GET /actuator/health/readiness` 200, `/` contains `id="root"`, `/config.json` returned the map style, the stream delivered `event:vehicle-position` (matched with `grep 'event: *vehicle-position'`), ingest logged `mqtt_connected`. Restart counts afterwards: `hsl-dual-0` 0, `hsl-entity-operator` 0, `schema-registry` 0, `console-server` 0, `hfp-feed-ingest` 0, `strimzi-cluster-operator` 1.
- `gate.fish --e2e` (run after the cluster was deleted): `build-images`, `trivy-images`, `e2e` PASS; 5 test lines visible in the log all PASSED.
- `gate.fish --full`, run last on the final tree (about 10 minutes): exit 0, 27 steps PASS, including `trivy-config`, `service-accounts`, `osv-scanner`, `trivy-fs`, `gradle-check`, both pytest runs, `vitest`, `vite-build` and `schema-regen`.

### Operator restarts: hardening or the host?

Two cluster starts showed `strimzi-cluster-operator` restarting (3 times in the first, once in the cold start; 01-16 recorded 0). My reading, not proven by an A/B run: host pressure. Evidence: the startup probe patch from 01-16 is intact in the rendered Deployment (`failureThreshold 30`, `periodSeconds 10`); the operator log of the cold start shows `LeaderElector: Exception occurred while acquiring lock ... PATCH ... Operation cannot be fulfilled on leases` then `Stopped being a leader => exiting` (a resourceVersion conflict on the lease renewal, no `Forbidden` anywhere in the log, so it is not the RBAC bindings I deleted, and the process ran as uid 10001 with a read-only root without an error); in the first start the probe timeouts (`context deadline exceeded`, 1 s default timeout) hit the schema-registry and the Kafka readiness script (`timed out after 5s`) as well as the operator; host `free` showed 83 to 120 MB free, about 2.5 to 2.7 GB available, against about 3.9 GB in 01-16, with other containers running on the host. What would settle it: the same cold start with the component removed from the overlays, on a quiet host. I did not run that. I did not add `timeoutSeconds` to the operator probes.

## Tests, per CLAUDE.md "Test tasks"

I wrote no test file; the new checks are gate steps over the real tools, shown red by flipping one line each, then restored:

- `service-accounts`: deleted the line `- serviceaccount.yaml` from `deploy/base/hfp-feed-ingest/kustomization.yaml`; `gate --fast` exit 1 with `check_service_accounts: deploy/overlays/local-services renders no ServiceAccount named: hfp-feed-ingest`, then green after restoring it.
- `trivy-config` and the component: deleted the `components: - ../../components/hardened-workload` lines from `deploy/overlays/local-services/kustomization.yaml`; `gate --fast` exit 1, `trivy-config` FAIL with 46 failures (LOW 24, MEDIUM 12, HIGH 10), for example KSV-0001, KSV-0003, KSV-0004 on every container of `console-server` and `hfp-feed-ingest`; green after restoring it. Expected values are literals (the gate asserts exit status, not a value read from a fixture).
- `trivy-images`: the first `--scan` run was red on `libpam` CVE-2025-6020 (4 rows) and green after the Dockerfile layer was added; this is a find-then-fix, not a one-line flip of production code.
- `osv-scanner` and `trivy-fs`: seen red as the raw tools before the dependency fixes (18 and 2 findings) and green after; I did not flip the gate steps themselves.
- Not flipped: the `.trivyignore.yaml` expiry (no entry has expired yet), the `--scan` mode, `supply-chain.yml`. `/review-tests` was not run: no test file was added.

## Not verified

- Anything on GitHub: no workflow ran; the Trivy DB cache and registry rate limits are untested.
- The map in a browser after maplibre-gl 5 to 6 (unit tests and the build pass only).
- A Kafka with `rack`, Connect or MirrorMaker after the two deleted ClusterRoleBindings.
- Whether the operator restarts are the host or the component (see above).
- `trivy fs` licence results depend on the Gradle cache (Trivy reads POMs from it); on a runner without one the licence part finds fewer packages and cannot go red.
- The Strimzi custom resource is outside Trivy's Kubernetes checks; its values come from the same component, and I read them from the live pods, but no gate step fails if the Kafka template is dropped.
- `rushmore update` was not run (the Constitution was edited by hand; the tool was not tried).
- The pre-commit hook is not installed in this checkout (`core.hooksPath` unset), so commits did not run the gate; I ran it by hand.
- Line count against a per-file approach: the component and its replacements are 105 lines; the per-file security blocks I had already written for five files (three Deployments, the Kafka resource, the operator patch) were 116 lines (472 lines in those files before, 356 after), plus the three ServiceAccount files (12 lines) and one component line in each of three overlays. At today's four workloads it is roughly even; the saving is that a fifth workload adds 0 security lines instead of about 25 to 35, and the values cannot drift between files.
