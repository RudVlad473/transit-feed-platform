# Plan 04-02, Task 1: registry evidence for the package approval

Read on 2026-12-07. Nothing is installed; `package.json` and the lockfile are unchanged.
Task 3 copies this into `04-02-SUMMARY.md`, together with the user's answer.

## The four packages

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

`@axe-core/playwright` has a `prepare` script (`pnpm exec playwright install && pnpm run build`).
npm and pnpm do not run `prepare` for a package installed from the registry.

The `ajv` / `ajv-formats` pairing the research marked ASSUMED is declared by the package:
`ajv-formats@3.0.1` lists `ajv ^8.0.0` as a dependency and as an optional peer.

## Also entering the lockfile with `ajv`

Predicted from the declared ranges; no resolve was run.

| Package | Version | Published | Install script | OSV |
|---|---|---|---|---|
| `fast-uri` | 3.1.9 (newest 3.x; registry latest is 4.2.4) | 2026-10-19 (49 days) | none | none |
| `json-schema-traverse` | 1.0.0 | 2020-12-13 | none | none |
| `require-from-string` | 2.0.2 | 2018-04-09 | none | none |

`fast-deep-equal@3.1.3` is already locked. Neither tracked lockfile holds `axe-core`,
`@axe-core/playwright`, `ajv` 8, `ajv-formats`, `fast-uri` or `require-from-string` today.

## The older-version alternative for axe

`@axe-core/playwright@4.14.0` (2026-10-15) declares `axe-core ~4.14.0`, which still resolves to
4.14.1, so choosing it alone does not avoid the young `axe-core`. The older pair is
`@axe-core/playwright@4.13.0` (2026-08-11), which declares `~4.13.0`, resolving to
`axe-core@4.13.0` (2026-08-05). OSV lists no advisory for either.

## Sources

- Version, publish time, repository, maintainers, publisher, scripts, dependencies, licence,
  provenance type: `npm view <name>@<version> --json` against `https://registry.npmjs.org/<name>`.
- `hasInstallScript`: the same URL with `Accept: application/vnd.npm.install-v1+json`.
- Provenance workflow and commit: `https://registry.npmjs.org/-/npm/v1/attestations/<name>@<version>`.
- Weekly downloads: `https://api.npmjs.org/downloads/point/last-week/<name>`.
- Advisories: `https://api.osv.dev/v1/querybatch`. As a control, the same API returned 12
  advisories for `fast-uri@3.0.1`.

## Not verified

- The provenance statements were decoded and read; their signatures were not verified.
- No tarball was downloaded or compared with its repository.
- The npmjs.com pages were not opened; the values come from the registry APIs.
- `gate.fish --scan` has not run for these packages. It runs in Task 3, after approval.
