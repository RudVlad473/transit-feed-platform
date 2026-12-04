---
created: 2026-12-02T20:00:00.000Z
title: Hold the ingest layering rule with an import-linter contract
area: ingest
severity: minor
files:
  - services/hfp-feed-ingest/pyproject.toml
  - docs/engineering-practices/CONSTITUTION.md
---

## Resolved

By plan 02-12, with two `forbidden` contracts over the `pipeline/` layout instead of the `layers`
contract proposed below, which names the old flat layout. The contracts are in the service's
`pyproject.toml`; the gate step is `import-linter`. A full ordering of the layers is not held.

## Problem

The Constitution's layering rule says dependencies point inward: boundary, then stages, then domain types. For
`hfp-feed-ingest` no `import-linter` contract was found in the service's `pyproject.toml` or the root one
(searched 2026-12-02), so a wrong import would not fail a check.

## Solution

Pin `import-linter` and add a contract. A starting point, not run:

```toml
[tool.importlinter]
root_package = "hfp_feed_ingest"

[[tool.importlinter.contracts]]
name = "dependencies point inward"
type = "layers"
containers = ["hfp_feed_ingest"]
layers = ["__main__", "record | health | normalize", "accept", "parsing", "log | settings | generated"]
```

1. Add the pin and a gate step beside `pytest-hfp-feed-ingest`.
2. Run it against the clean tree and against a deliberately wrong import (it must fail), and record both.
3. Name the gate step in the Constitution where it states the layering rule.

It sees static imports only.
