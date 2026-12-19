# Router: shared/

**Split by:** is it settings a tool reads, or code a service imports or ships?

| Goes in | What |
| --- | --- |
| `configs/<concern>/` | settings several build units' tools read, one folder per concern, not per tool: `typescript/` (the package `@transit-feed/config`), `java/` (the Gradle build: wrapper, settings, `java/buildSrc/`, Checkstyle), `python/` (ruff, sqlfluff, basedpyright), `supply-chain/` (Trivy, OSV-Scanner, gitleaks) |
| `libs/<thing>/<language>/` | code several services use, one folder for the one thing it knows about, the language below it: `event-log/`, `observability/`, `container-fixtures/`, `schema-registry/`; also a script run by path that a service image ships (`schema-registry/`) |

**Not here:** code one service runs goes in `services/`, a script no service image ships in `scripts/`, schemas in `schemas/` and `contracts/`.

**Adding:** a Python lib joins the uv workspace and the gate's per-member steps; a Java lib joins
`configs/java/settings.gradle.kts` with the convention plugin. No `common`, `misc`, `utils` or `helpers`.
