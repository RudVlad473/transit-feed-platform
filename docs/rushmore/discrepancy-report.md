# Discrepancy Report

Generated 2026-11-25 by `rushmore init`, beside `entity-router-polyglot.md`. It lists existing files that do not match the Convention just settled for their entity kind. It reports what the repository does; it does not say whether the Convention or the outlier should change.

Only three kinds have instances today: the Python script, the Quint specs and the Markdown documents. Every other kind has no file yet, and is listed as 0 found.

| Entity Kind      | Instances checked | Found | Detail                                                                                    |
| ---------------- | ----------------- | ----- | ----------------------------------------------------------------------------------------- |
| Script           | 1                 | 1     | see Notes                                                                                 |
| Python module    | 1                 | 0     | `sample_hfp.py` is `snake_case`                                                           |
| Behaviour spec   | 2                 | 0     | `stream-cleaner.qnt`, `live-view.qnt` are `kebab-case` stems of a component               |
| CLI flags        | 1                 | 0     | `sample_hfp.py` uses `--per-type`, `--seconds`, `--types`, `--fields`, `--topic`, `--out` |
| Every other kind | 0                 | 0     | no instance exists                                                                        |

## Notes

- Script: `scripts/sample_hfp.py` fails `ruff check` with `SIM115` (line 45, `open()` without a context manager) and `ruff format --check` (the file would be reformatted; its lines are longer than the 88-column default). Both ran on 2026-11-25 with ruff 0.16.8 and no project config. Whether to change the file or to set a line length is the project's call.
- Behaviour spec: `stream-cleaner.qnt` line 7 names an invariant `inv_partition` that the module does not define. This is a document defect, recorded in `DEFERRED.md`, not a naming discrepancy.
