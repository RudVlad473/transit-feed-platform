# Deferred items

Out-of-scope findings logged by executors. Not fixed in the plan that found them.

## 01-13: the gate's `gitleaks dir .` scans git-ignored recordings

Found 2026-11-26 while running `fish scripts/checks/gate.fish --fast` for plan 01-13. `check_secrets` in `scripts/checks/gate.fish` runs `gitleaks dir . --no-banner --redact`, which reads the git-ignored `data/` directory too. With the HFP recordings present (`data/hfp-vp-0800.jsonl` 2.7 GB, `data/hfp-vp-0800-full.jsonl` 3.3 GB) it scanned 6.23 GB and took 9 min 34 s, so one `--fast` run took 10 min 59 s against a few seconds without them. Plan 01-14 owns the gate. Options for its owner: scan `gitleaks dir` with a `--gitleaks-ignore-path` or a config `[allowlist]` for `data/`, or scan only the files git tracks. No pre-commit hook is installed in this checkout (`.git/hooks` holds only samples and `core.hooksPath` is unset), so commits were not slowed; installing the hook as it stands would put this delay on every commit while the recordings exist.
