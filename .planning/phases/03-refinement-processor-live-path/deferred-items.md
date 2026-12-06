# Deferred items, phase 3

Found while executing a plan, outside what the plan's changes caused, and not fixed there.

## From 03-01

- `gate.fish --fast` step `ruff` fails on `ruff format --check .` for two committed planning documents,
  `.planning/phases/03-refinement-processor-live-path/03-PATTERNS.md` (the Python block at line 63) and
  `03-RESEARCH.md` (the sketch under "Code Examples", about line 442). ruff formats Python blocks inside
  Markdown, and both blocks are written as sketches that are not ruff-formatted. Neither file was touched by
  plan 01, and `ruff check .` passes. A fix is to reformat the two blocks (or to exclude `.planning` from
  `ruff format`); it was not made here because those documents are the planner's and the researcher's.
  Resolved by the orchestrator in 03e2e5b (both blocks reformatted; `gate.fish --fast` passes).
- `gate.fish` has an `uv-lock-hfp-feed-ingest` step but none for the new workspace member
  `refinement-processor`. The root `uv lock --check` covers the one lock file, so nothing is unguarded today;
  a per-service step and the mypy, import-linter and pytest steps for the processor are the "Wave 0 Gaps" of
  `03-RESEARCH.md` and belong to the plan that writes the processor's code.
