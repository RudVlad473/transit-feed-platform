---
phase: 01-thin-path
plan: 01
subsystem: supply-chain
tags: [pip, npm, package-review]
requires: []
provides:
  - verdict per pip and npm package installed in Phase 1
affects: [01-03, 01-04, 01-05, 01-06, 01-07, 01-08, 01-09, 01-10, 01-11, 01-12, 01-13, 01-14, 01-15, 01-16, 01-17]
actuals:
  tokens: 1000
  tasks: 1
  commits: 1
requirements-completed: [PLAT-05, PLAT-09]
---

# Phase 01 Plan 01: Package review Summary

All 31 pip and npm packages approved on 2026-11-25. The user delegated the call ("use best judgment") after reviewing registry metadata (publisher, repository link, release count, latest release date) for every package.

## Package review

| # | Registry | Package | Verdict |
|---|----------|---------|---------|
| 1 | pip | paho-mqtt | verified |
| 2 | pip | confluent-kafka | verified |
| 3 | pip | fastavro | verified |
| 4 | pip | pydantic | verified |
| 5 | pip | pydantic-settings | verified |
| 6 | pip | dataclasses-avroschema | verified |
| 7 | pip | pytest | verified |
| 8 | pip | pytest-randomly | verified |
| 9 | pip | pytest-socket | verified |
| 10 | pip | mypy | verified |
| 11 | pip | pyyaml | verified |
| 12 | pip | types-pyyaml | verified |
| 13 | npm | react | verified |
| 14 | npm | react-dom | verified |
| 15 | npm | react-map-gl | verified |
| 16 | npm | maplibre-gl | verified (pin version 5 per ADR 0010) |
| 17 | npm | @deck.gl/core | verified |
| 18 | npm | @deck.gl/layers | verified |
| 19 | npm | @deck.gl/maplibre | verified |
| 20 | npm | typescript | verified |
| 21 | npm | vite | verified |
| 22 | npm | @vitejs/plugin-react | verified |
| 23 | npm | vitest | verified |
| 24 | npm | jsdom | verified |
| 25 | npm | @testing-library/react | verified |
| 26 | npm | @testing-library/dom | verified |
| 27 | npm | @types/react | verified |
| 28 | npm | @types/react-dom | verified |
| 29 | npm | ajv | verified |
| 30 | npm | json-schema-to-typescript | verified |
| 31 | npm | @playwright/test | verified |

Rejected: none. Review covered names and publishers, not package contents; transitive dependencies are held by `uv.lock` and `pnpm-lock.yaml`.
