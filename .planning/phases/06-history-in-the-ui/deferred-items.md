<!-- markdownlint-disable MD013 -->
<!-- The repository's documents keep one paragraph per line. -->

# Phase 6 deferred items

Found while executing this phase's plans, outside their scope, and not fixed.

## Prod's processor was evicted twice after release 0.32.0 (found by 06-01, 2026-12-22)

Read on prod, read-only: `refinement-processor-584b759d99-qfbzl` (created 2026-12-21T15:37Z) and `-rjnpf` (created 2026-12-22T00:32Z) both ended `Evicted`, "Usage of EmptyDir volume \"checkpoint\" exceeds the limit \"512Mi\"". `rjnpf` was evicted at 11:56:01Z on 12-22 and `-mkblj` replaced it. No cause was looked for, and no alert exists for it (C-045).
