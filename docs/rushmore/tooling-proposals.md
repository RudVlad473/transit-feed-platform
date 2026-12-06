# Tooling Proposals

Generated 2026-11-25 by `rushmore init`; updated 2026-11-27 by `rushmore update` after phase 1. Each row names a real tool that could check a row of `entity-router-polyglot.md` that has `Enforcement: none`, or says that the proposal is now wired. Nothing was installed by this file; the tool names come from the stack's documents and general knowledge, not from a search made this run.

Installed and used on 2026-11-27: `ruff` 0.16.8, `mypy` 2.4.1 (a dev dependency of `hfp-feed-ingest`), `gitleaks` 8.30.1, `markdownlint-cli2` 0.23.2, `shellcheck`, `docker`, `uv`, `java` 21, `node`, `pnpm`, and, pinned in `mise.toml`, `k3d` 5.9.0, `kubectl` 1.36.6, `kustomize` 5.8.3, `gradle` 9.9.2, `kubeconform` 0.8.0, `hadolint` 2.15.1, `actionlint` 1.7.12, `trivy` 0.76.2 and `osv-scanner` 2.7.1; Checkstyle 14.4.0, ErrorProne 2.53.0, NullAway 0.14.4 and ArchUnit 1.5.1 run through Gradle. Not installed: `yamllint`, `sqlfluff`, `pre-commit` (the hook is a plain git hook), `dbt`.

| Rows covered                                  | Tool                     | State                                                                                      | Covers                            |
| --------------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------ | --------------------------------- |
| Java types, services, controllers, filters    | Checkstyle               | wired for `IllegalCatch` and a ban on `default` labels; `TypeName` and suffix patterns not | `TypeName` and suffix patterns    |
| Java layering, mapper and publisher placement | ArchUnit                 | wired: `ArchitectureTest` holds the mapper, layering and suffix rules                      | package and class-name rules      |
| Java absence                                  | NullAway with ErrorProne | wired: errors in `compileJava` for every package under `dev.transitfeed`                   | `NullAway:AnnotatedPackages`      |
| Python naming                                 | ruff `N` rules           | wired: family `N` is selected in the root `pyproject.toml`                                 | `N801`, `N802`, `N999`            |
| Python types                                  | mypy                     | wired: `--strict` in the gate step `mypy`                                                  | `--strict`, `--disallow-any-expr` |
| Frontend naming and style                     | ESLint with typed rules  | proposal, not installed; `tsc --noEmit` is the only frontend check                         | component, hook and file names    |
| SQL models                                    | sqlfluff                 | not installed                                                                              | dbt model names and style         |
| YAML and manifests                            | yamllint, kubeconform    | `kubeconform` wired over each rendered overlay; `yamllint` not installed                   | manifest syntax and schema        |
| Dockerfiles                                   | hadolint                 | wired: gate step `hadolint`                                                                | pinned bases, layer rules         |
| Workflow files                                | actionlint               | wired: gate step `actionlint`                                                              | GitHub Actions syntax             |
| Image and dependency scan                     | trivy, osv-scanner       | wired: Section 4's Command                                                                 | CVEs in images and lockfiles      |
| Fish scripts                                  | `fish -n`                | proposal, not wired                                                                        | fish syntax                       |
| Mutation tests                                | PIT, mutmut              | named in `docs/stack/CONVENTIONS.md`, not wired                                            | Test rigor rule 4                 |

## Notes

- Python module names: no `ruff` rule bans `utils`, `helpers`, `common` or `misc`; the catalog was searched for module and file name rules. A small script is the fallback, and `EP-12` holds it by review until then.
- Frontend: TypeScript with `strict` is decided, so the console has Router rows. No linter or formatter is chosen for it; ESLint with typed rules is the likely tool.
