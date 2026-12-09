---
phase: 04-live-map-hardening
plan: 30
subsystem: tooling
tags: [prettier, typescript, gate, checkpoint]
status: checkpoint
# Measured from the ledger: three task commits (5f91c7e, 6bced2c, 24947af). The docs commit that holds this SUMMARY follows plan_head_after.
commits: 3
plan_head_before: 6fbe0bddba18582140f579d56c3ceec648b901a3
plan_head_after: 24947af966f2fb52e6a19109af1ccc242f1c622a
actuals:
  tokens: 14000   # chars/4 over the files changed, formatting rewrites of tests/browser excluded
  tasks: 1        # of 3: Task 1 done, Task 2 is the open blocking checkpoint, Task 3 not run
  commits: 3
requires:
  - phase: 04-live-map-hardening (plan 29)
    provides: "the gate's fast block this plan extends"
provides:
  - "code-style/typescript/prettier-base.mjs, the one set of Prettier options"
  - "tests/browser formatted by that base, and the gate step prettier-browser"
affects: [04-31, 04-32, 04-37, 04-33]
key-decisions:
  - "The base is a plain module imported by relative path and imports no package (plan, Claude's discretion on todo questions 2 and 4)"
---

# Phase 4 Plan 30: One Prettier base, the browser type check and the shared pins (stopped at Task 2) Summary

Task 1 is done and committed. The plan stops at Task 2, the blocking checkpoint on the `@types/node` version. Nothing was installed for it, Task 3 did not run, and the plan is not complete: STATE.md and ROADMAP.md are not advanced.

## Task 1: both packages format from one Prettier base (done)

| Commit | What |
| --- | --- |
| `5f91c7e` | `code-style/typescript/prettier-base.mjs` holds `semi`, `singleQuote`, `trailingComma`, `printWidth`, `tabWidth`. `services/console-client/prettier.config.mjs` spreads it and adds `prettier-plugin-tailwindcss` and `tailwindStylesheet`; `.prettierrc.json` is `git rm`ed. `tests/browser` gets `prettier` 3.10.1 (the version the client already locks, same registry integrity `sha512-70vp3ZUY...`), the `format` and `format:check` scripts, a `prettier.config.mjs` spreading the base, and a `.prettierignore` (`node_modules`, `playwright-report`, `test-results`, `map-origin`, `pnpm-lock.yaml`). The lockfile gained exactly one package, `prettier@3.10.1`, which has no dependencies. |
| `6bced2c` | The reformat alone: 20 files of `tests/browser` (2-space to the base's 4, wrapping at 120). `git diff -w` over the same change is 103 insertions and 58 deletions, so the rest is indentation. Besides the `.ts` files, Prettier also rewrote `package.json`, `tsconfig.json` and `perf/trace-zoom.mjs`. |
| `24947af` | Step `prettier-browser` (`pnpm --dir tests/browser run format:check`) in the `--fast` block of `gate.fish`, after `eslint-browser`. |

Verification run:

- `pnpm --dir services/console-client run format:check` right after the move: "All matched files use Prettier code style!" (T-04-46: the client's output is unchanged, so the options are the same and the Tailwind plugin still loads from the client's own `node_modules`).
- `pnpm --dir tests/browser run format:check` and `run lint`: clean after the reformat.
- `fish scripts/checks/gate.fish --fast` exit 0, with `PASS prettier-browser` among the lines (`PASS eslint-browser` before it). Acceptance: `grep -c prettier-browser scripts/checks/gate.fish` is 1, `code-style/typescript/prettier-base.mjs` exists, `services/console-client/.prettierrc.json` is gone.

Prettier's shared-config documentation (Context7, `/prettier/prettier`) says a shared config cannot be extended through the `package.json` or `.prettierrc` string form and that the way to override is a JS config file that imports and spreads it; `prettier.config.mjs` is a supported name in 3.x. That is the shape used.

Task 1 is `type="tracer"`; its feedback gate (re-run `<verify>` end to end) is the `gate.fish --fast` run above, which passed before the checkpoint.

## Task 2: the `@types/node` checkpoint (open, never auto-approved)

### What the type check needs

`pnpm --dir tests/browser exec tsc --noEmit` fails with 16 errors, run read-only at `24947af` (the todo said 10 at an older commit, the plan 16 at `19f1878`; the count is unchanged since):

```text
accessibility.spec.ts(1,27): TS2591 Cannot find name 'node:fs/promises'
event-log.ts(2,26):          TS2591 Cannot find name 'node:child_process'
event-log.ts(3,27):          TS2591 Cannot find name 'node:util'
event-log.ts(131,46):        TS7006 Parameter 'line' implicitly has an 'any' type
event-log.ts(137,23):        TS7006 Parameter 'text' implicitly has an 'any' type
feed-properties.spec.ts(28,25), (30,63): TS2591 Cannot find name 'process'
frame-contracts.ts(4,30):    TS2591 'node:fs'
frame-contracts.ts(5,31):    TS2591 'node:url'
map-origin.ts(1,28):         TS2591 'node:fs'
map-origin.ts(2,31):         TS2591 'node:url'
publish-scenario.ts(1,26):   TS2591 'node:child_process'
publish-scenario.ts(2,27):   TS2591 'node:crypto'
publish-scenario.ts(3,34):   TS2591 'node:fs/promises'
publish-scenario.ts(4,31):   TS2591 'node:url'
publish-scenario.ts(5,27):   TS2591 'node:util'
```

14 are TS2591 (Node built-in modules and `process`, no declarations: `tsconfig.json` has `"types": []` and no `@types/node`), 2 are TS7006 in `event-log.ts`. The plan expects the two TS7006 to be fixed by typing the parameters once the Node types exist; I did not verify that they follow from the missing Node types, since nothing was installed.

### Candidate

Registry facts read on 2026-12-09 with `npm view` (metadata only, no install) and the OSV API:

| Fact | Value |
| --- | --- |
| Candidate | `@types/node@24.19.4`, the newest 24.x |
| Published | 2026-11-25T11:36:21Z (14 days before 2026-12-09, so past the 7-day window) |
| Licence | MIT |
| Source | `https://github.com/DefinitelyTyped/DefinitelyTyped.git`, directory `types/node`; `gitHead` is null in the registry record |
| Publisher | one maintainer, `types <ts-npm-types@microsoft.com>` (DefinitelyTyped's publishing account) |
| Install script | none (`scripts` is empty); not deprecated |
| Integrity | `sha512-s04odlR3ksJrLu7QLi+pddkWLD0RmSbcP9KuWn2/ozQKAp/YgwBC/6x9kJj8yAzZnGPfxePm7zm7nysVPCRagw==`, shasum `0e3f4b1d395738577d4d0e08f9403b00eae8f3d4`, 88 files, 2,615,153 bytes unpacked; two registry signatures (key `SHA256:DhQ8wR5A...`) |
| Provenance attestation | none (`dist.attestations` is null): the integrity hash and the signatures are what the registry publishes, and nothing ties the tarball to a source commit |
| Advisories | OSV returns no entry for `@types/node` 24.19.4 or for `undici-types` 7.24.6 |
| Weekly downloads | 725,182,657 for 2026-12-02 to 2026-12-08, for the whole package, all versions; there is no per-version figure |
| Dependency | `undici-types >=7.24.0 <7.24.7`, not mentioned in the plan. The lockfile would resolve it to 7.24.6 (published 2026-03-25, MIT, no install script, no dependencies, with an attestation), which `services/console-client/pnpm-lock.yaml` already holds. It is new to `tests/browser`'s lockfile: that lockfile would gain two packages, not one |
| Node match | host Node v24.22.2; the client's `Dockerfile` builds `FROM node:24-slim@sha256:873f586f...` |
| Already in the repo | `@types/node@25.9.10` in the client's lockfile as a transitive package of Vite (published 2026-11-24); a different major, not usable for Node 24 types without a mismatch |

Neighbours, for comparison: 24.19.3 was published 2026-11-25T07:35Z (four hours before 24.19.4); 24.19.2 on 2026-10-09 (61 days old, same `undici-types` range). I did not read what changed between 24.19.2 and 24.19.4.

### Options

1. **Approve `24.19.4`** (the newest 24.x; recommended). Task 3 runs: exact pin, `"types": ["node"]`, the two parameters typed, the steps `tsc-browser` and `typescript-pins`, the Constitution lines, `rushmore update`. Cost: two new packages in the browser lockfile (`@types/node`, `undici-types` 7.24.6), no provenance attestation on the first, and the pin gets an eye in `gate.fish --full` (OSV-Scanner and `trivy fs`).
2. **Approve another 24.x version** (for example `24.19.2`, older and longer in the registry). Same Task 3. Costs the same two packages; gains a longer soak, loses whatever 24.19.3 and 24.19.4 changed (unread).
3. **`no`**. Task 3 does not run, nothing more is committed, and the phase run stops here. The browser type check the todo asks for and 04-31's type-aware ESLint rules for `tests/browser` both need Node's types, and the plan found no package-free route (hand-written declarations of the built-ins are code to maintain in place of a package). Plans 04-31, 04-32, 04-37 and 04-33 do not start until the user decides how criterion 9 proceeds, and are revised to that decision first. What stays done: the Prettier base, the reformat and `prettier-browser`.

Recommendation: option 1. The package is the Node 24 line DefinitelyTyped publishes for exactly this host and image, MIT, without an install script, 14 days old, with no OSV entry, and the one transitive dependency is already locked and scanned in this repository. The two things the user should weigh are the missing provenance attestation and the unread difference to 24.19.2.

### What I did not verify

- That installing `24.19.4` clears all 16 errors (the one with TypeScript 6 aliased as `typescript` included): not installed, by instruction.
- That the version's content matches the DefinitelyTyped source: not compared, and no attestation exists to compare against.
- The npm page itself was not opened; the facts above come from the registry's metadata and the OSV API.

## Deviations from Plan

None - Task 1 executed as written. The one addition inside it: the `.prettierignore` also lists `playwright-report` and `test-results` (generated, already gitignored), which the plan's list ("reports, results, the saved map files, the lockfile") names.

## Known Stubs

None.

## Threat Flags

None. No new network endpoint, auth path or file access at a trust boundary.

## Self-Check: PASSED

- FOUND: `code-style/typescript/prettier-base.mjs`, `services/console-client/prettier.config.mjs`, `tests/browser/prettier.config.mjs`, `tests/browser/.prettierignore`; `services/console-client/.prettierrc.json` is absent.
- FOUND commits `5f91c7e`, `6bced2c`, `24947af` in `HEAD`'s history.
