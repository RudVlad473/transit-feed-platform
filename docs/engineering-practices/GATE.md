<!-- markdownlint-disable MD013 -->

# The gate: modes and decisions

The rules are in [CONSTITUTION.md](CONSTITUTION.md) Section 5. The gate is `scripts/checks/gate.fish`.

## Gate modes

- `--fast` (the pre-commit hook): static checks, including
  - the `no-ignored-source` step, which fails when an ignore rule hides a source file under `services/*/src` or `shared/**/src` (the Gradle build logic's sources are among the latter);
  - the import contracts of the ingest (`import-linter`) and of the processor (`import-linter-refinement-processor`);
  - the `ast-grep` step (the rules of `sgconfig.yml`: no SQL text in a Python string, no stream input or output in the processor's core, no streaming query started by its use case, no integration or `enable_socket` mark set in a test file, no Python function nested in a function) and the `sql-files` step (`sqlfluff` over every `.sql` file, with the settings of `shared/configs/python/.sqlfluff`, passed by `--config`);
  - the check that no real overlay carries test mode (`no-test-mode-in-real-overlays`, which reads the stack `deploy/stacks/services` and, below `deploy/overlays/`, `nonprod/1-operators`, `nonprod/2-platform`, `nonprod/4-front`, `prod/0-flux`, `prod/1-operators`, `prod/2-platform`, `prod/3-jobs`, `prod/4-services` and `prod/5-front`);
  - the `exposed-services` step, which holds for each environment on its own that only `console-server` and `traefik` are reachable from outside the cluster and that every front route leads to `console-server`;
  - the `front-proxy-trust` step, which fails when the `proxyprotocol` flags of either environment's rendered Traefik are not the two `trustedips` flags holding the `proxyAddress` values of `deploy/server/front-proxy/networks.yaml`, and when a render has no Deployment `traefik`;
  - three checks of what prod may run, each over every folder of `deploy/overlays/prod/`: `no-ephemeral-kafka-in-prod` fails on a KafkaNodePool whose storage, or a volume of it, is `ephemeral`, and when no pool is rendered; `no-flag-service-in-prod` fails on an object named or labelled `flipt`, a `flipt` image and a `FLAG_SERVICE_URL` setting; `no-prunable-data-in-prod` fails on a PersistentVolumeClaim, Namespace, CustomResourceDefinition, Kafka, KafkaNodePool or KafkaTopic without the annotation `kustomize.toolkit.fluxcd.io/prune: disabled`, and when no claim or no Namespace is rendered;
  - the `workload-*` steps, one for each rendered overlay of both environments: the workload-spec check and `kubeconform` over the render;
  - the `service-accounts` step, which fails when a Deployment, a Job or a CronJob names a `ServiceAccount` that its render does not hold;
  - the render checks of `nonprod/3-services`, which carries test mode on purpose, beside the real ones;
  - `trivy config` over the rendered overlays and the Dockerfiles; each render is written to `build/scan/` under its path below `deploy/overlays/` or `deploy/stacks/` (the path `shared/configs/supply-chain/.trivyignore.yaml` names), and any other file there is removed first;
  - the `promtool` step: `promtool check config --syntax-only` over `prometheus.yml`, `promtool check rules` over `rules.yml` and `promtool test rules` over `rules_test.yml`. `promtool` is pinned in `mise.toml` and, for now, is one minor version behind the Prometheus image whose files it checks, because no build matching the image exists to pin.
- `--full`: `--fast`; the `gradle-check` step, `shared/configs/java/gradlew -p shared/configs/java check` over every Gradle project, the shared library `:event-log-client` included; the test suites with each service's integration tests, for which it builds `mosquitto:dev`, `refinement-processor:dev` and `console-server:dev`, among them the ingest's `test_schema_registry_integration.py`, which registers every subject twice on a throwaway registry, expects the same ids and checks compatibility against the schema at `SCHEMA_BASELINE_REF`, else `HEAD`; then OSV-Scanner, `trivy fs` and the `trivy-licences` step, which fails when Trivy reads no licence for `pnpm-lock.yaml`. A plain `--full` runs all three of its parts, with the processor's integration suite unsharded; `--full --part <part>` runs one (`mise run gate:full --part java` passes its arguments through to the script):
  - `--part other`: the `--fast` checks and every suite except the two below, with the console build and the schema regen check. The console's suite runs its stories in Chromium, so the step `playwright-chromium` installs the headless shell first;
  - `--part java`: `gradle-check`, then the lockfile and tree scans, which read the Gradle cache it fills, installing the workspace first because `other` did not run;
  - `--part processor-integration`: builds `refinement-processor:dev` and `console-server:dev` (the history read path's boundary test runs both) and runs the processor's integration suite. Test files named after the part are the only ones run; with `--except` they are left out instead. The shards of `gate.yml` use both: `SHARD_1` and `SHARD_2` name the files of shards 1 and 2, and shard 3 runs `--except` those two lists, so a new file runs there without an edit. When a shard's time drifts from the others' by more than a minute, read the per-file times off a CI log (the timestamps of pytest's per-file lines) and move files between the lists.
- `--images`: build the images, then `trivy image` over each.
- `--scan`: `pnpm install`, OSV-Scanner, `trivy fs`, `trivy-licences`, the image build, `trivy image`, and the remote image scan.
- `--remote-images`: the third-party image scan alone; needs kustomize, yq, trivy and network.
- `--browser`: compares the shared components of the console with their committed images (`visual-regression`, which needs no cluster; the images hold this machine's font rendering), deploys the working tree to nonprod, runs the spec files named in `gate.fish` against it (through `cluster.fish run`, which refuses while the flag `live-feed` is on) and fails when a title in its `browser_required_titles` did not run and pass (`scripts/checks/check_browser_report.fish`).

The remote image scan is on the timer and not in `--images`, because an advisory appears against an image nobody touched, a push must not fail on one, and registries rate-limit anonymous pulls.

## CI and nonprod

The job `gate` of `gate.yml` is six jobs run side by side, one failing job not cancelling the others: the parts `other` and `java`, `--images`, and the shards 1/3, 2/3 and 3/3 of the part `processor-integration`.

CI never deploys to nonprod (phase 04.1 CONTEXT). The job `publish` of `gate.yml`, which runs on a push to `main` once every job of `gate` has passed and releases to prod, is no gate mode; what it refuses is in [ADR-tech-0022](../adr/tech/0022-gitops-flux-oci-releases.md). No workflow runs the browser specs, which need the nonprod cluster (user decision 2026-12-07).

## Existing tool before script

User decision 2026-12-06: "instead of writing custom scripts we should consider using existing solutions to not create legacy and bloat we have to sustain".

The existing means a plan names before writing a script: a built-in check of a pinned tool, a `git`, `yq` or `jq` query, a Dockerfile or build-tool feature, a framework or build plugin, a mise task.

pytest-split was not taken for the shards: it is a new dependency (user brief 2026-12-19), and it splits a test file across groups, so module-scoped containers start twice. The shards are file lists in `gate.yml`.
