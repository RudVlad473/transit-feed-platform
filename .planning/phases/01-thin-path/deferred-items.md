# Deferred items

Out-of-scope findings logged by executors. Not fixed in the plan that found them.

## 01-13: the gate's `gitleaks dir .` scans git-ignored recordings

Found 2026-11-26 while running `fish scripts/checks/gate.fish --fast` for plan 01-13. `check_secrets` in `scripts/checks/gate.fish` runs `gitleaks dir . --no-banner --redact`, which reads the git-ignored `data/` directory too. With the HFP recordings present (`data/hfp-vp-0800.jsonl` 2.7 GB, `data/hfp-vp-0800-full.jsonl` 3.3 GB) it scanned 6.23 GB and took 9 min 34 s, so one `--fast` run took 10 min 59 s against a few seconds without them. Plan 01-14 owns the gate. Options for its owner: scan `gitleaks dir` with a `--gitleaks-ignore-path` or a config `[allowlist]` for `data/`, or scan only the files git tracks. No pre-commit hook is installed in this checkout (`.git/hooks` holds only samples and `core.hooksPath` is unset), so commits were not slowed; installing the hook as it stands would put this delay on every commit while the recordings exist.

## 01-23: `gate.fish --scan` fails on a HIGH Debian package in the hfp-feed-ingest base image

Found 2026-11-29 (scan started 14:51:18Z) while running `fish scripts/checks/gate.fish --scan` for plan 01-23. `trivy-images` exits 1 on one finding, in `hfp-feed-ingest:dev (debian 12.15)`: `libzstd1` 1.5.4+dfsg2-5, CVE-2026-124851 (HIGH, "zstd: Zstandard Information Disclosure via Uninitialized Buffer"), fixed in 1.5.4+dfsg2-5+deb12u1. It is an operating-system package of the base image `python:3.13.18-slim-bookworm@sha256:f0fa218d...` in `services/hfp-feed-ingest/Dockerfile`, not a package plan 01-22 added, so plan 01-23 neither pins past it nor edits that Dockerfile. The scan's other steps passed: `osv-scanner` (326 packages in `services/console-client/pnpm-lock.yaml`, no issues), `trivy-fs` and `build-images`; the console-server image has 0 findings. Options for the owner: bump the base image digest once a `python:3.13-slim-bookworm` build carries `1.5.4+dfsg2-5+deb12u1`, add `apt-get upgrade libzstd1` to the runtime stage, or accept the finding in the trivy config with a reason. Not checked: whether a newer base image already carries the fix.
