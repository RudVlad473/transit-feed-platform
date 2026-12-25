---
created: 2026-12-25T21:00:00Z
title: Tune the Vehicle age limit against a measured day
area: serving
severity: minor
resolves_phase: 7
files:
  - project.toml
---

## Problem

`[vehicle] age_limit_seconds = 30` in `project.toml` is an assumption: about 3 times the longest gap between two reports of one Vehicle in one sample (11.89 s, `[playhead]`).

## Solution

Confirm or change it against a measured day, with its value and provenance recorded, as success criterion 3 of Phase 7 in `.planning/ROADMAP.md` says.
