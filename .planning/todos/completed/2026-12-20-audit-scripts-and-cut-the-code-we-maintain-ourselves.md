---
created: 2026-12-20T14:14:06Z
title: Audit scripts/ and cut the code we maintain ourselves
area: tooling
severity: minor
files:
  - scripts/checks/gate.fish
  - scripts/router.md
  - mise.toml
---

## Problem

User, 2026-12-20: "right now we have a gate.fish that's almost a thousand lines long. i want us to
audit the whole 'scripts' folder ... the idea for us is to reduce amount of code we have to maintain
ourselves. pick up this todo after this phase is done, and do it".

**When: straight after Phase 05.3 closes, before other work. The user asked for it to be done, not only
planned.**

On 2026-12-20: `gate.fish` is 939 lines, and the `.fish`, `.py` and `.sh` files under `scripts/` are
about 4,800 lines.

## Solution

Audit every script and each job inside `gate.fish`, and give each one verdict:

1. **Not needed:** delete it.
2. **A tool we already use does it natively** (mise, Gradle, uv, pytest, Skaffold, Kustomize, Flux,
   Trivy, GitHub Actions and so on): use that. Check the tool's current docs, not memory.
3. **An external solution does it:** name it, with what it costs to adopt.
4. **Has to stay our own:** say why.

Then carry out the verdicts. The measure is less code of our own.

A case to include: `gate.fish --full` without `--part` exited 1 silently from commit `ef195df` until it
was fixed on 2026-12-20, because a failed `set -q` left a status that `set` kept.

## Result, 2026-12-20

Done. Verdicts in `.planning/quick/261220-scripts-audit/AUDIT-run.md` and `AUDIT-checks.md`, what was carried
out in `DONE-run.md` and `DONE-checks.md`, review and its fixes in `REVIEW.md`. Net of docs, 445 lines went from
the cluster side and 254 from the checks; `gate.fish` went from 940 to under 780 lines.

Not carried out:

- Rego rules for the manifest checks: the user rejected them on 2026-12-12, so they need the user's approval.
- The browser report check stays.
- Front proxy to Compose, `install_flux`, upkeep and kubeconfig: proposed, not done.
- The measure scripts stay (Constitution PQ-12), and so does `log_command`.
