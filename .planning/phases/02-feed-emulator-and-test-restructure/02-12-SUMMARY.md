---
phase: 02-feed-emulator-and-test-restructure
plan: 12
subsystem: architecture
tags: [python, pipes-and-filters, import-linter, mypy, gate, refactor]
status: complete
completed: 2026-12-04
requires:
  - phase: 02-09
    provides: "the ingest's integration tests"
  - phase: 02-11
    provides: "the restructured test layout"
  - phase: 02-01
    provides: "approval of import-linter 2.17"
provides:
  - "package hfp_feed_ingest.pipeline: pipeline.py, accept.py, normalize.py, record.py, parsing/"
  - "two import-linter contracts in the service's pyproject.toml and the gate step import-linter"
affects: [02-13, 02-14, 02-15]
tech-stack:
  added: ["import-linter 2.17 (grimp 3.20, click 8.5.1, rich 15.0.0, markdown-it-py 4.3.0, mdurl 0.1.2), dev only"]
  patterns:
    - "A Python pipeline keeps its stages, their order and parsing in pipeline/, which receives adapters as arguments"
key-files:
  created:
    - services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/__init__.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/tests/__init__.py
  modified:
    - services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/pipeline.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/__main__.py
    - services/hfp-feed-ingest/pyproject.toml
    - uv.lock
    - scripts/checks/gate.fish
    - services/hfp-feed-ingest/README.md
    - docs/engineering-practices/CONSTITUTION.md
    - docs/rushmore/entity-router-polyglot.md
    - docs/stack/CONVENTIONS.md
key-decisions:
  - "The function keeps the name ingest_message; renaming was not asked"
  - "test_tracer_one_report.py moved to pipeline/tests with the other tests of the moved modules"
  - "The Constitution names the pipeline layout and points to the contracts and gate step for refused imports, without restating them"
requirements-completed: [VER-12]
actuals:
  tokens: 19133
  tasks: 3
  commits: 4
commits: 4
plan_head_before: 1653c10a7081859fc30788d1065e1a8ef422e4f0
plan_head_after: 38fe70418f47c853052dd20ae845376193360986
coverage:
  - id: D1
    description: "The stages live in pipeline/ and behave as before"
    requirement: "VER-12"
    verification:
      - kind: unit
        ref: "uv --directory services/hfp-feed-ingest run pytest (237 passed, same case list)"
        status: pass
      - kind: integration
        ref: "uv --directory services/hfp-feed-ingest run pytest -m integration (5 passed)"
        status: pass
      - kind: other
        ref: "docker build of hfp-feed-ingest:dev, then import of hfp_feed_ingest.__main__ in the image"
        status: pass
    human_judgment: false
  - id: D2
    description: "A wrong import in the pipeline fails a gate step"
    verification:
      - kind: other
        ref: "lint-imports --no-cache: 0 kept 2 broken on the violating tree, 2 kept 0 broken clean"
        status: pass
    human_judgment: false
  - id: D3
    description: "mypy still refuses Any in the parsing modules at their new path"
    verification:
      - kind: other
        ref: "probe in pipeline/parsing/topic.py: error with the new module name, success with the old one"
        status: pass
    human_judgment: false
  - id: D4
    description: "The documents describe the tree as it is"
    verification: []
    human_judgment: true
    rationale: "No check reads the prose"
duration: 21min
---

# Phase 2 Plan 12: pipes and filters in the ingest Summary

The ingest's stages, their order and the parsing are now in `hfp_feed_ingest.pipeline`, and a gate
step `import-linter` fails when the pipeline imports an adapter, `paho` or `confluent_kafka`. About
21 min from 2026-12-04T15:01:32Z, 3 tasks.

## Commits

| Task | Commit | What |
|---|---|---|
| 1 | `1ff02d3` | the move, imports, tests and the mypy override name |
| 2 | `46e03da` | import-linter 2.17, two contracts, gate step |
| fix | `e753366` | `pipeline/tests/__init__.py` |
| 3 | `38fe704` | documents and todos |

## The gate line

```bash
uv --directory services/hfp-feed-ingest run env PYTHONPATH=src lint-imports --no-cache
```

It runs as written, in `--fast` and `--full`. It sees static imports only; the service README and
the comment above `[tool.importlinter]` say so.

## Shown failing

- **mypy override:** `_PROBE = __import__("json").loads("1")` added to `pipeline/parsing/topic.py`.
  With `hfp_feed_ingest.pipeline.parsing.*`: `Expression has type "Any"`, exit 1. With the old name
  (a temporary copy of the config): `Success`, exit 0. Restored; the file equals the old one.
- **Contracts:** `import paho.mqtt.client` and an import of `adapters.event_log` added to
  `pipeline/record.py`: `0 kept, 2 broken`, exit 1. Restored: `2 kept, 0 broken`, exit 0.

No test was added, so no test file has a flipped line.

## Evidence

- Before the move: 237 unit cases passed, 5 integration cases collected. After: the same 237 case
  names (with `test_ingest.py` read as `test_pipeline.py`), integration 5 passed.
- mypy: no issues in 39 source files. `uv lock` added exactly the six packages approved in 02-01;
  `osv-scanner` over `uv.lock`: no issues.
- `behaviour-kept` printed on the final tree. The image excludes `tests/` folders
  (`.dockerignore`), so the added `__init__.py` does not change it.
- `gate.fish --fast` exit 0 before the Task 1 commit, before the Task 2 commit, and once over the
  final content before `e753366` and `38fe704`.

## Deviations from Plan

**1. [Rule 1 - Bug] The contracts did not cover the pipeline tests**
- **Found during:** Task 3, checking the README's claim that they did.
- **Issue:** my Task 1 move left `pipeline/tests` without `__init__.py`. pytest and mypy ran its
  files, import-linter did not see them and still reported `2 kept, 0 broken`.
- **Fix:** the empty `__init__.py`; `grimp` then lists the five test modules.
- **Commit:** `e753366`
- **No test holds this.** A new `tests/` folder under `pipeline/` without `__init__.py` would be
  unseen again; the README records it.

**2. Files beyond the plan's list**
- `docs/rushmore/entity-router-polyglot.md` and `docs/stack/CONVENTIONS.md` named the old
  `parsing/` path.
- Three pending ingest todos listed `normalize.py` or `record.py`; their `files` entries now point
  at the new paths. Their other entries lack `src/` as before and were left.
- The Constitution's Section 3 Command gained the `lint-imports` line, and its adapter row's
  Enforcement cell no longer says review-only for what the contracts list.
- The moved todo got a short "Resolved" note: it proposes a `layers` contract that was not built.

## Not verified

- The rebuilt image was not deployed to the cluster and the browser specs were not run.
- `gate.fish --full`, `--images` and `--scan` were not run; no CI run, nothing was pushed.
- No `/rushmore review`, `/review-tests` or `/review-comments` was run by this executor.

## Left for later

- This plan added a lint rule, so `CLAUDE.md` asks for `rushmore update` before the phase ships. Not
  run.
- The 2026-12-03 refactor todo stays pending: it also covers `console-server` (plans 14 and 15).
- `import-linter` holds no ordering among `models`, `settings` and `log`, nor what adapters import.

- VER-12 is also declared by plans 02-13 and 02-14, so it stays Pending.

## Known Stubs

None.

## Self-Check: PASSED

`1ff02d3`, `46e03da`, `e753366` and `38fe704` are ancestors of HEAD; the `pipeline/` files exist; the
old `ingest.py`, `accept.py`, `normalize.py`, `record.py` and `parsing/` are gone from the package
root.
