---
created: 2026-12-23T19:30:00Z
title: Give the history reader a read-only identity on the history store
area: security
severity: major
files:
  - deploy/base/refinement-processor/deployment-history-reader.yaml
  - deploy/base/seaweedfs
---

## Problem

The history reader, the one pod that answers requests from outside, runs with the SeaweedFS admin keys from the Secret `seaweedfs-credentials`. It only reads two tables, but a flaw in it would let a caller rewrite or delete the stored history, which cannot be collected again. A security review of 2026-12-23 reported it, and no Phase 6 plan covers it.

## Solution

First find out what SeaweedFS can restrict: the S3 API on 8333, and separately the Iceberg REST catalog on 8181. If both allow it, create a read-only identity, give the reader its own Secret, and prove on nonprod that the reader still answers and that a write with its keys is refused. If either does not, report what remains open and what would close it, and leave the choice to the user.

Settle this before Phase 6 is pushed. Change nonprod only.
