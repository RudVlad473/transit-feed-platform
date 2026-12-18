<!-- markdownlint-disable MD013 -->

# The gate: modes and decisions

The rules are in [CONSTITUTION.md](CONSTITUTION.md) Section 5. The gate is `scripts/checks/gate.fish`.

## Gate modes

- `--fast` (the pre-commit hook): static checks, including
  - the `no-ignored-source` step, which fails when an ignore rule hides a source file under `services/*/src`, `shared/**/src` or `buildSrc/src`;
  - the import contracts of the ingest (`import-linter`) and of the processor (`import-linter-refinement-processor`);
  - the `ast-grep` step (the rules of `sgconfig.yml`: no SQL text in a Python string, no stream input or output in the processor's core, no streaming query started by its use case, no integration or `enable_socket` mark set in a test file) and the `sql-files` step (`sqlfluff` over every `.sql` file, configured under `[tool.sqlfluff]` in `pyproject.toml`);
  - the check that no real overlay carries test mode (`no-test-mode-in-real-overlays`, which reads `nonprod/1-operators`, `nonprod/2-platform`, `services`, `nonprod/4-front`, `prod/0-flux`, `prod/1-operators`, `prod/2-platform`, `prod/3-jobs`, `prod/4-services` and `prod/5-front`);
  - the `exposed-services` step, which holds for each environment on its own that only `console-server` and `traefik` are reachable from outside the cluster and that every front route leads to `console-server`;
  - the `front-proxy-trust` step, which fails when the `proxyprotocol` flags of either environment's rendered Traefik are not the two `trustedips` flags holding the `proxyAddress` values of `deploy/front-proxy/networks.yaml`, and when a render has no Deployment `traefik`;
  - three checks of what prod may run, each over every folder of `deploy/overlays/prod/`: `no-ephemeral-kafka-in-prod` fails on a KafkaNodePool whose storage, or a volume of it, is `ephemeral`, and when no pool is rendered; `no-flag-service-in-prod` fails on an object named or labelled `flipt`, a `flipt` image and a `FLAG_SERVICE_URL` setting; `no-prunable-data-in-prod` fails on a PersistentVolumeClaim, Namespace, CustomResourceDefinition, Kafka, KafkaNodePool or KafkaTopic without the annotation `kustomize.toolkit.fluxcd.io/prune: disabled`, and when no claim or no Namespace is rendered;
  - the `workload-*` steps, one for each rendered overlay of both environments: the workload-spec check and `kubeconform` over the render;
  - the `service-accounts` step, which fails when a Deployment, a Job or a CronJob names a `ServiceAccount` that its render does not hold;
  - the render checks of `nonprod/3-services`, which carries test mode on purpose, beside the real ones;
  - `trivy config` over the rendered overlays and the Dockerfiles; each render is written to `build/scan/` under its overlay's path below `deploy/overlays/` (the path `.trivyignore.yaml` names), and any other file there is removed first;
  - the `promtool` step: `promtool check config --syntax-only` over `prometheus.yml` and `promtool check rules` over `rules.yml`, with no rule test because no unit test has a YAML file as its subject. `promtool` is pinned in `mise.toml` and, for now, is one minor version behind the Prometheus image whose files it checks, because no build matching the image exists to pin.
- `--full`: `--fast`; the `gradle-check` step, `./gradlew check` over every Gradle project, the shared library `:event-log-client` included; the test suites with each service's integration tests, for which it builds `mosquitto:dev` and `refinement-processor:dev`; the `schema-compat` step, which registers every subject twice on a throwaway compose Kafka and registry, expects the same ids and checks compatibility against the schema at `SCHEMA_BASELINE_REF`, else `HEAD`; then OSV-Scanner, `trivy fs` and the `trivy-licences` step, which fails when Trivy reads no licence for `pnpm-lock.yaml`.
- `--images`: build the images, then `trivy image` over each.
- `--scan`: `pnpm install`, OSV-Scanner, `trivy fs`, `trivy-licences`, the image build, `trivy image`, and the remote image scan.
- `--remote-images`: the third-party image scan alone; needs kustomize, yq, trivy and network.
- `--browser`: deploys the working tree to nonprod, runs the spec files named in `gate.fish` against it (through `cluster.fish run`, which refuses while the flag `live-feed` is on) and fails when a title in its `browser_required_titles` did not run and pass (`scripts/checks/check_browser_report.fish`). When the step that runs Playwright through `cluster.fish run` fails, the mode prints how long this machine's tasks waited for CPU, disk and memory during that step, its cluster checks included (the totals of `/proc/pressure/`), because a case can exceed its time limit on a stalled machine with no change at fault.

The remote image scan is on the timer and not in `--images`, because an advisory appears against an image nobody touched, a push must not fail on one, and registries rate-limit anonymous pulls.

## CI and nonprod

CI never deploys to nonprod (phase 04.1 CONTEXT). The job `publish` of `gate.yml`, which runs after `gate` on a push to `main` and releases to prod, is no gate mode; what it refuses is in [ADR-tech-0022](../adr/tech/0022-gitops-flux-oci-releases.md). No workflow runs the browser specs, which need the nonprod cluster (user decision 2026-12-07).

## Existing tool before script

User decision 2026-12-06: "instead of writing custom scripts we should consider using existing solutions to not create legacy and bloat we have to sustain".

The existing means a plan names before writing a script: a built-in check of a pinned tool, a `git`, `yq` or `jq` query, a Dockerfile or build-tool feature, a framework or build plugin, a mise task.
