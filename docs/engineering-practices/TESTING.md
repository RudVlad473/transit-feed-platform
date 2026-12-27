<!-- markdownlint-disable MD013 -->

# Testing: commands and procedures

The rules are in [CONSTITUTION.md](CONSTITUTION.md) Section 2. This file holds the commands and procedures they point at.

## Browser tests

`tests/browser` follows the four-layer testing preset, `docs/reference/architecture-presets/four-layer-testing/typescript.md` in `custom-ai-skills`. The boundary tier's contracts are those of `ADR-tech-0017`, amended 2026-12-10.

The page under test is the working tree's. The suite's `webServer` runs the client's script `preview`, which builds the page and serves it at `http://127.0.0.1:18474` with `vercel.json`'s headers, and the page calls nonprod's server through the tunnel ([NONPROD.md](NONPROD.md#the-consoles-page)). A change of the page needs no deploy; a change of a service does. The suite does not use a server already on that port, which could be serving another build: it fails.

To check a deployed page, name it and the server it calls, and nothing is built or served:

```bash
CONSOLE_BASE_URL=https://nonprod-hsl-rudvlad473.vercel.app CONSOLE_API_ORIGIN=https://nonprod.hsl-rudvlad473.duckdns.org mise run browser:page-load
```

`CONSOLE_BASE_URL` is the page. `CONSOLE_API_ORIGIN` is the origin that page calls: without it the suite takes the tunnel's and aborts the page's requests to any other. The cases that publish a scenario still send it through the tunnel.

## The history read path's boundary test

`test_history_boundary_integration.py`, in the integration tests of `refinement-processor`, runs `console-server`'s built image, its consumer off, against the built image's history reader and the real history store (`ADR-tech-0023`). `gate.fish --full` runs it in its `processor-integration` part, which builds both images first:

```bash
fish scripts/checks/gate.fish --full --part processor-integration src/refinement_processor/tests/integration/test_history_boundary_integration.py
```

A plain `pytest -m integration` of the processor needs both images, `fish scripts/cluster/deploy/build_images.fish refinement-processor console-server`, and builds neither: after a change to either service, build them again first.

## Running from the repository root

`uv run pytest` from the repository root runs the scenario model's tests and those of the repository checks (`scripts/checks/tests`, which need `fish`, `git` and `gitleaks`) only, because the root `pyproject.toml` sets `testpaths`.

## Replaying a random run

| Run                                                        | What it prints                                                                                                           | Replay                                                                                                   |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| ingest, unit and integration (pytest-randomly, Hypothesis) | `Using --randomly-seed=N` (order) and `hypothesis seed: --hypothesis-seed=N` (examples; a `-q` run prints it at the end) | the same command with `--randomly-seed=N --hypothesis-seed=N`                                            |
| console (Vitest)                                           | `Running tests with seed "N"`                                                                                            | `pnpm --dir services/console-client run test --sequence.seed=N`                                          |
| scenario and check tests (pytest-randomly)                 | `Using --randomly-seed=N`                                                                                                | the same command with `--randomly-seed=N`                                                                |

The class and method order seed of console-server and of `:event-log-client` is not printed. A replayed stack run draws the same scenarios with new vehicle numbers.

## Edit-run loop

| Scope                    | Command                                                                                                                                           |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Python, one case         | `uv run --project services/hfp-feed-ingest pytest services/hfp-feed-ingest/src/hfp_feed_ingest/application/tests/unit/test_record.py::<case>`     |
| Python, one file         | the same command with the file path alone                                                                                                         |
| Python, the suite        | `uv --directory services/hfp-feed-ingest run pytest`                                                                                              |
| Python, a shared library | `uv --directory shared/libs/observability/python run pytest`                                                                                           |
| Java, one case or class  | `shared/configs/java/gradlew -p shared/configs/java :console-server:test --tests '<class>.<method>'`, or `--tests '<class>'`                      |
| Java, the suite          | `shared/configs/java/gradlew -p shared/configs/java :console-server:test`                                                                         |
| Java library, one class  | `shared/configs/java/gradlew -p shared/configs/java :event-log-client:test --tests '<class>'`                                                     |
| Java library, the suite  | `shared/configs/java/gradlew -p shared/configs/java :event-log-client:test`                                                                       |
| Console, one file        | `pnpm --dir services/console-client exec vitest run <file>`                                                                                       |
| Console, the suite       | `pnpm --dir services/console-client run test`                                                                                                     |
| Console, shared images   | `mise run dev:check-screenshots`; `mise run dev:check-screenshots -- --update-snapshots` accepts a wanted change                                   |
| Browser specs, one file  | `mise run nonprod:run -- pnpm --dir tests/browser exec playwright test <file>`                                                                    |
| Browser specs, a project | `mise run browser:<project>`                                                                                                                      |

- For Python, `-k <expression>` and `-m <marker>` select more (`-m integration` for the integration tests).
- For Java, add `--rerun` to run the tests again when nothing changed, since Gradle otherwise reports them up to date.
- The gate's `--full` mode runs `shared/configs/java/gradlew -p shared/configs/java check` over every Java project: its tests, Checkstyle and compile checks.
- Browser specs need `mise run nonprod:deploy` first when a service or a manifest changed; the page is built from the tree by the run itself. The cluster start is in [NONPROD.md](NONPROD.md).
- The full log of a failing run is `build/reports/tests/test/index.html` for Gradle, and the `--junitxml` file for pytest.
- pytest and JUnit both show expected against actual.
- A passing run reports the cases it ran: pytest per file, and Gradle one `PASSED` line per case through `testLogging`.

## Verifying a change

How an agent verifies a change, by what changed (`docs/stack/DEFAULTS.md` C-039):

- Stream and domain logic: a unit or topology test.
- A service against real Kafka, registry and PostgreSQL: Testcontainers.
- The path from the feed to the map: `mise run nonprod:deploy` for what changed in a service, then the browser specs (`mise run browser:<project>`).
- The console: `mise run browser:<project>`, once for each project. It saves a screenshot of the map, the attribution element and the table under `tests/browser/test-results/`.
- A component or a token of the console: its stories (the console's suite), `mise run dev:check-screenshots`, and before the user looks, the [handover rubric](HANDOVER_RUBRIC.md).
- Any change to the console's dependencies or to the Content-Security-Policy: the same browser runs, because the unit tests cannot see it.
- What console-server reads from Kafka at startup or sends on connect: the running nonprod cluster, through the tunnel. Read the first event of `mise run nonprod:stream 15` after the replay line is in the pod's log; it must be `vehicle-backlog`.
- The observer, the topic's timestamp type or the management port: the reading itself, either the exposition of `console-server-metrics` on port 8081 or the Prometheus query `mise run nonprod:metric '<query>'` ([PERFORMANCE.md](PERFORMANCE.md), "Reading the live readings").
- CI: a pull request and its CI run (`gh run list`, Constitution Section 5).
- Before a phase is called done: `/code-review` and GSD's reviewer.
