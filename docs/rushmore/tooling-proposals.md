# Tooling Proposals

Generated 2026-11-25 by `rushmore init`. Each row names a real tool that is not installed or not wired and could check a row of `entity-router-polyglot.md` that has `Enforcement: none`. These are proposals only: nothing was installed, and the tool names come from the stack's documents and general knowledge, not from a search made this run.

Installed and used: `ruff` 0.16.8, `gitleaks` 8.30.1, `markdownlint-cli2` 0.23.2, `shellcheck`, `docker`, `uv`, `java` 21, `node`, `pnpm`. Not installed: `gradle`, `mypy`, `yamllint`, `hadolint`, `kubeconform`, `kustomize`, `kubectl`, `k3d`, `trivy`, `sqlfluff`, `pre-commit`, `dbt`.

| Rows covered                                  | Tool                     | State                                | Covers                            |
| --------------------------------------------- | ------------------------ | ------------------------------------ | --------------------------------- |
| Java types, services, controllers, filters    | Checkstyle               | not wired                            | `TypeName` and suffix patterns    |
| Java layering, mapper and publisher placement | ArchUnit                 | named in `docs/stack/CONVENTIONS.md`, not wired | package and class-name rules      |
| Java absence                                  | NullAway with ErrorProne | named in `docs/stack/CONVENTIONS.md`, not wired | `@NullMarked` packages            |
| Python naming                                 | ruff `N` rules           | installed, no config                 | `N801`, `N802`, `N999`            |
| Python types                                  | mypy                     | not installed                        | `--strict`, `--disallow-any-expr` |
| SQL models                                    | sqlfluff                 | not installed                        | dbt model names and style         |
| YAML and manifests                            | yamllint, kubeconform    | not installed                        | manifest syntax and schema        |
| Dockerfiles                                   | hadolint                 | not installed                        | pinned bases, layer rules         |
| Workflow files                                | actionlint               | not installed                        | GitHub Actions syntax             |
| Image and dependency scan                     | trivy                    | not installed                        | CVEs in images and lockfiles      |
| Mutation tests                                | PIT, mutmut              | named in `docs/stack/CONVENTIONS.md`, not wired | Test rigor rule 4                 |

## Notes

- Python module names: no `ruff` rule bans `utils`, `helpers`, `common` or `misc`; the catalog was searched for module and file name rules. A small script is the fallback, and `EP-12` holds it by review until then.
- Frontend: no row covers the console, because TypeScript or JavaScript is not decided. ESLint with typed rules is the likely tool once it is.
