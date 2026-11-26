# Defaults

Two-way decisions with a nameable default. No research, no ADR. Each line opens with its `docs/stack/TRIAGE.md` id.

- C-024 Test layer: unit and logic — the language's standard runner (JUnit for the JVM code, pytest for the Python code); switch freely, tests do not import the runner's internals beyond assertions.
- C-025 Test layer: topology tests of stream logic with no broker — Kafka Streams' own test driver, as the architecture's Verification section already names.
- C-026 Test layer: integration through real containers — Testcontainers for JVM and Python, one end-to-end path through the thin Live path.
- C-027 Test layer: shallow component tests for the console — the frontend's standard component test runner with Testing Library.
- C-028 Test layer: end-to-end in a real browser — Playwright against the local cluster.
- C-030 Coverage verification tool and threshold — JaCoCo for the JVM, coverage.py for Python, the frontend runner's built-in coverage; no enforced threshold until real code exists.
- C-031 Replay determinism check in CI — a rerun of a fixed period twice and a diff of the output topic; written as a plain test, no extra tool.
- C-032 Metrics, dashboards and the SLI computation — Micrometer, Prometheus and Grafana; the SLI is a ratio query over counters.
- C-033 Logging format and where logs go — structured lines to standard output; the cluster collects them.
- C-034 Secrets handling in the cluster — Kubernetes Secret objects mounted as files or environment variables, never baked into images; the Feed and the OpenFreeMap tiles need no key.
- C-035 Container image build and base-image pinning — one Dockerfile per service, base images pinned by digest.
- C-036 Manifest tooling — plain YAML with Kustomize overlays; revisit when GitOps is adopted.
- C-037 JVM build tool and Python dependency tooling — Gradle for the JVM code, uv with exact `name==version` pins for Python.
- C-038 Accessibility checks in CI — axe through Playwright plus a manual keyboard pass.
- C-039 CI system for the repository — GitHub Actions workflow files; the first gate may run locally because no remote exists yet.
