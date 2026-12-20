# Discrepancy Report

Generated 2026-11-25 by `rushmore init`, beside the Router (now `entity-router.md`, whose rows are not re-scanned here); the one finding was re-read on 2026-11-27 by `rushmore update`. It lists existing files that do not match the Convention just settled for their entity kind. It reports what the repository does; it does not say whether the Convention or the outlier should change.

On 2026-11-25 only one kind had instances, the Python script. Every other kind had no file yet and was listed as 0 found. The repository now holds code of many kinds (Java, Python, TypeScript, manifests, fish scripts). The update did not re-scan every kind: only the finding below was re-checked, and the first re-scan of the new kinds is the first `rushmore audit`.

| Entity Kind      | Instances checked | Found | Detail                                                                                    |
| ---------------- | ----------------- | ----- | ----------------------------------------------------------------------------------------- |
| Script           | 1                 | 0     | resolved: see Notes                                                                       |
| Python module    | 1                 | 0     | `sample_hfp.py` is `snake_case`                                                           |
| CLI flags        | 1                 | 0     | `sample_hfp.py` uses `--per-type`, `--seconds`, `--types`, `--fields`, `--topic`, `--out` |
| Every other kind | not re-scanned    | -     | see above                                                                                 |

## Notes

- Script: the 2026-11-25 finding was that `scripts/sample_hfp.py` failed `ruff check` with `SIM115` (line 45, `open()` without a context manager) and `ruff format --check`, with ruff 0.16.8 and no project config. Plan 01-02 fixed both and added the Python configuration (commit `4f87be9`), and the file now sits at `scripts/feed/sample_hfp.py`. On 2026-11-27 `ruff check scripts/feed/sample_hfp.py` printed `All checks passed!` and `ruff format --check scripts/feed/sample_hfp.py` printed `1 file already formatted`, with the root `pyproject.toml` config. The script was deleted on 2026-12-20: `mise run feed:sample` runs `mosquitto_sub`.
