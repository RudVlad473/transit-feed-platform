---
phase: 04-live-map-hardening
plan: 02
subsystem: testing
tags: [axe-core, ajv, ajv-formats, playwright, pnpm, supply-chain]

requires: []
provides:
  - "@axe-core/playwright 4.14.1, ajv 8.20.0 and ajv-formats 3.0.1 as exact devDependencies of tests/browser"
  - "axe-core 4.14.1 locked in tests/browser/pnpm-lock.yaml"
affects: [04-16, 04-17, accessibility spec, browser boundary test]

actuals:
  tokens: 3500
  tasks: 3
  commits: 2
plan_head_before: a3a9766cba4deafca38b39c03fc275cbfec7f817
plan_head_after: 248bb29b9a4a33e5840a986e8b695e9f101c50d4

tech-stack:
  added: ["@axe-core/playwright 4.14.1", "axe-core 4.14.1", "ajv 8.20.0", "ajv-formats 3.0.1"]
  patterns: []

key-files:
  created: []
  modified:
    - tests/browser/package.json
    - tests/browser/pnpm-lock.yaml

key-decisions:
  - "The user approved @axe-core/playwright 4.14.1, axe-core 4.14.1, ajv 8.20.0 and ajv-formats 3.0.1 on 2026-12-07, over the older axe 4.13.0 pair"

patterns-established: []

# The plan's declared IDs. Neither requirement is met by this plan, which only installs packages;
# both stay open in REQUIREMENTS.md until the plans that share them finish.
requirements-completed: [VER-09, VER-10]

coverage:
  - id: D1
    description: "The approved packages are pinned exactly and locked in tests/browser"
    verification:
      - kind: other
        ref: "jq -e over tests/browser/package.json devDependencies; pnpm --dir tests/browser run lint"
        status: pass
    human_judgment: false
  - id: D2
    description: "The supply-chain scan passes with the new lockfile"
    verification:
      - kind: other
        ref: "fish scripts/checks/gate.fish --scan"
        status: pass
    human_judgment: false

duration: 6min
completed: 2026-12-07
status: complete
---

# Phase 4 Plan 02: Package legitimacy gate Summary

**axe 4.14.1 and ajv 8.20.0 (with ajv-formats 3.0.1) are pinned in the browser test project, installed after the user approved them, and OSV-Scanner reports no issues**

## Performance

- **Duration:** about 6 min of work, not counting the wait at the approval checkpoint
- **Completed:** 2026-12-07
- **Tasks:** 3
- **Files modified:** 2

## Accomplishments

- Registry evidence collected before any install (below).
- Three exact devDependencies added; `axe-core` resolved to 4.14.1.
- `gate.fish --scan` passed with no finding.

## Approval

The user was offered:

1. approve all four as planned: `@axe-core/playwright` 4.14.1, `axe-core` 4.14.1, `ajv` 8.20.0, `ajv-formats` 3.0.1
2. older axe
3. refuse some or all

The user replied "1".

The question named four packages. Three more entered the lockfile as dependencies of `ajv`: `fast-uri` 3.1.9, `json-schema-traverse` 1.0.0 and `require-from-string` 2.0.2. They are listed in the evidence below.

## Registry evidence

Read on 2026-12-07, before the install.

| | `@axe-core/playwright` | `axe-core` | `ajv` | `ajv-formats` |
|---|---|---|---|---|
| Version | 4.14.1 | 4.14.1 (what `~4.14.1` resolves to) | 8.20.0 | 3.0.1 |
| Published (UTC) | 2026-11-24 15:59 | 2026-11-16 11:56 | 2026-04-24 15:22 | 2024-03-30 11:30 |
| Age in days | 13 | 21 | 227 | 982 |
| Is the registry's latest | yes | yes | yes | yes |
| Repository | github.com/dequelabs/axe-core-npm | github.com/dequelabs/axe-core | github.com/ajv-validator/ajv | github.com/ajv-validator/ajv-formats |
| Maintainers | dqlabs, wilcofiers, dylanb, npmdeque, stephendeque | dylanb, wilcofiers, dqlabs, npmdeque | blakeembrey, esp | esp, jason-green, additiveamateur |
| Published by | GitHub Actions (OIDC) | GitHub Actions (OIDC) | esp | jason-green |
| SLSA provenance | yes: `deploy.yml` on `master`, commit `722c21c` | yes: `deploy.yml` on `master`, commit `c3f48c6` | none | none |
| `preinstall` / `install` / `postinstall` | none | none | none | none |
| Registry `hasInstallScript` | false | false | false | false |
| Dependencies | `axe-core ~4.14.1` | none | `fast-deep-equal ^3.1.3`, `fast-uri ^3.0.1`, `json-schema-traverse ^1.0.0`, `require-from-string ^2.0.2` | `ajv ^8.0.0` |
| Peer dependencies | `playwright-core >= 1.0.0` (1.65.1 already locked) | none | none | `ajv ^8.0.0` (optional) |
| Weekly downloads, 2026-11-30 to 2026-12-06 | 30,994,523 | 126,636,894 | 569,126,418 | 227,721,927 |
| Licence | MPL-2.0 | MPL-2.0 | MIT | MIT |
| OSV advisories for this version | none | none | none | none |

`@axe-core/playwright` has a `prepare` script (`pnpm exec playwright install && pnpm run build`). npm and pnpm do not run `prepare` for a package installed from the registry.

The `ajv` / `ajv-formats` pairing the research marked ASSUMED is declared by the package: `ajv-formats@3.0.1` lists `ajv ^8.0.0` as a dependency and as an optional peer.

### Entered the lockfile with `ajv`

| Package | Version | Published | Install script | OSV |
|---|---|---|---|---|
| `fast-uri` | 3.1.9 (newest 3.x; registry latest is 4.2.4) | 2026-10-19 (49 days) | none | none |
| `json-schema-traverse` | 1.0.0 | 2020-12-13 | none | none |
| `require-from-string` | 2.0.2 | 2018-04-09 | none | none |

`fast-deep-equal@3.1.3` was already locked.

### The older axe pair the user did not take

`@axe-core/playwright@4.14.0` (2026-10-15) declares `axe-core ~4.14.0`, which still resolves to 4.14.1. The older pair is `@axe-core/playwright@4.13.0` (2026-08-11) with `axe-core@4.13.0` (2026-08-05). OSV listed no advisory for either.

### Sources

- Version, publish time, repository, maintainers, publisher, scripts, dependencies, licence, provenance type: `npm view <name>@<version> --json` against `https://registry.npmjs.org/<name>`.
- `hasInstallScript`: the same URL with `Accept: application/vnd.npm.install-v1+json`.
- Provenance workflow and commit: `https://registry.npmjs.org/-/npm/v1/attestations/<name>@<version>`.
- Weekly downloads: `https://api.npmjs.org/downloads/point/last-week/<name>`.
- Advisories: `https://api.osv.dev/v1/querybatch`. As a control, the same API returned 12 advisories for `fast-uri@3.0.1`.

## Install and scan results

| Check | Result |
|---|---|
| The seven new lockfile entries | each `integrity` equals the registry's `dist.integrity` |
| `jq` pin check and `pnpm --dir tests/browser run lint` | both exit 0 |
| `gate.fish --scan` | exit 0: `osv-scanner`, `trivy-fs`, `build-images`, `trivy-images`, `trivy-remote-images` all PASS |
| OSV-Scanner over `tests/browser/pnpm-lock.yaml` | 111 packages, no issues |
| `gate.fish --fast` before the task commit | exit 0 |

`trivy-fs` shows 0 for `tests/browser/pnpm-lock.yaml`, but it logs "Suppressing dependencies for development and testing", and the new packages are all development dependencies or their dependencies. The vulnerability result for them therefore rests on OSV-Scanner, and the gate's licence scan did not cover them. Recorded in `deferred-items.md`.

Not verified: the provenance signatures, and the tarballs against their repositories.

## Task Commits

1. **Task 1: Re-resolve the four packages and collect the evidence** - `c36cb63` (docs)
2. **Task 2: The user approves or refuses each package** - no commit (checkpoint)
3. **Task 3: Install with exact pins and scan** - `248bb29` (chore)

## Files Created/Modified

- `tests/browser/package.json` - three exact devDependencies
- `tests/browser/pnpm-lock.yaml` - the seven new locked packages

## Decisions Made

The approval above. No other decision.

## Deviations from Plan

No auto-fixes. One difference in where a file lived: Task 1 wrote the evidence to `04-02-EVIDENCE.md` (`c36cb63`) instead of this SUMMARY. Its content is now here and the file is removed.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Plans 16 and 17 can import `@axe-core/playwright`, `ajv` and `ajv-formats` in `tests/browser`. No code imports them yet.
- `ajv` 6.15.0 stays in the lockfile for eslint. A draft 2020-12 validator comes from the `ajv/dist/2020` entry point of ajv 8: a one-off run in `tests/browser` accepted a valid `prefixItems` array and rejected two invalid ones. The same run printed a strict-mode warning about the tuple form, which plan 17 may meet with the real contracts.
- The phase added artifacts, so `CLAUDE.md` asks for `rushmore update` before the phase ships.

## Self-Check: PASSED

- `tests/browser/package.json`, `tests/browser/pnpm-lock.yaml`: present.
- `c36cb63`, `248bb29`: ancestors of HEAD.
- Acceptance greps for the three pins: 1 match each.

---
*Phase: 04-live-map-hardening*
*Completed: 2026-12-07*
