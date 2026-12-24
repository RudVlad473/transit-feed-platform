---
created: 2026-12-24T19:00:00Z
title: Bring Python and the scripts under the naming rules, and check them in the gate
area: naming
severity: major
resolves_phase: 7
files:
  - docs/rushmore/entity-router.md
  - scripts
  - services/hfp-feed-ingest
  - services/refinement-processor
  - shared/python
  - scripts/checks/gate.fish
---

## Problem

`docs/rushmore/entity-router.md` says every function name starts with a verb from a fixed list and names a closed set `<Noun>Enum` in Python. Only review holds this, for Python and fish alike. Counted on 2026-12-24, tests excluded:

| | Function names not starting with a listed verb | Enum classes ending in `Enum` |
| --- | --- | --- |
| `scripts/` (fish, sh, Python) | 67 of 155 | 0 of 6 |
| services and `shared/` Python | 92 of 152 | 4 of 18 |

The second row overstates a little: it includes shared test helpers and names a framework dictates (`do_GET`, `onQueryStarted`). Java and TypeScript were not counted.

## Solution

Both Python and the scripts (user, 2026-12-24).

1. Decide which verbs the list is missing (`wait`, `run`, `install`, `hold`, `read` read well in the scripts). The list is the user's to change.
2. Add a gate check for verb-first names and the `Enum` suffix, with framework names exempt. Unconfirmed: whether `ast-grep` can read fish.
3. Rename. Never change a value that is stored or sent; only names.

Related: `2026-12-23-split-the-refinement-processor-by-pod.md` moves the same Python files, so do the split first.
