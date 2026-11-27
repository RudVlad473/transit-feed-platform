# Lessons Learned

A lesson is a mistake made and fixed, a tool behaviour that surprised, or a workaround found where a tool existed, written so the next session does not repeat it. It is recorded here when it is true of this repository, and in the artifact a reader would open anyway (an ADR, `docs/stack/CONVENTIONS.md`, `CONSTITUTION.md`) when it belongs there. A lesson that only restates a fix already recorded in an ADR is not added.

## Protocol

1. After a failure, whether caught by a check, by review or by the user, ask whether a pattern can be named. If it can, add an entry below the same day.
2. One entry per lesson: a dated heading, then what happened, what would have caught it, and where the fix lives (a file path or a commit).
3. An entry that a check can hold becomes a check, and the entry points at it. A rule that only a reviewer can hold goes to `docs/engineering-practices/ENGINEERING_PREFERENCES.md`.
4. A claim about how a tool behaves carries the version and the date it was observed.
5. Before shipping a phase, read the entries added since the last phase and remove any that a check now holds.

## Entries

### 2026-11-27: the console rendered a blank page under its own Content-Security-Policy, and every unit test was green

What happened: the first Playwright run of plan 01-17 (Chromium 159, `@playwright/test` 1.65.1) showed an empty page. Three defects stacked, found one after another. Ajv compiled the schema with `new Function`, and `script-src 'self'` forbids that, so React never mounted. With that gone, the basemap stayed blank: MapLibre 6 derives its worker URL as `maplibre-gl-worker.mjs` beside its own chunk, which Vite never saw, so the build shipped no worker and the URL answered 404; and `worker-src blob:` would have refused it anyway. Vitest runs in jsdom, which enforces no Content-Security-Policy and has no workers, so 33 unit tests and the Java header test passed throughout.

What would have caught it: a real browser against the real response headers. `tests/browser/cluster-smoke.spec.ts` now does (page renders, a vector tile `<z>/<x>/<y>.pbf` arrives, headers hold), but it needs the cluster and the live feed, so it runs by hand and not in `gate.fish`. A change to the console's dependencies or to `SecurityHeadersFilter` is therefore checked only if someone runs it.

Where the fix lives: `faea83c` (no client-side Ajv), `61a413e` (`worker-src 'self' blob:`, pinned by `SecurityHeadersFilterTest`, which failed before the change and passes after), `7750ecc` (`setWorkerUrl` with the worker Vite builds). Run `pnpm --dir tests/browser exec playwright test` after any change to `services/console-client` dependencies or to the Content-Security-Policy.

### 2026-11-27: `playwright install --with-deps` cannot use the passwordless apt grant

What happened: it printed `sudo: A terminal is required to authenticate` and exited 1, although `sudo -n apt-get` is passwordless on this host. Playwright 1.65.1 runs its package install through `sudo sh -c`, and the grant covers `apt` and `apt-get` only.

What would have caught it: running the two halves apart. `playwright install chromium` downloads the browser with no sudo, `playwright install-deps --dry-run chromium` names the missing packages (here `xvfb` and `xserver-common`), and `sudo -n apt-get install -y <packages>` installs them.

Where the fix lives: this entry; `tests/browser` has no setup script, since a developer's host differs.

### 2026-11-27: the pre-commit hook was not active in the checkout where phase 1 was built

What happened: `git config core.hooksPath` printed nothing on 2026-11-27, so no commit of plan 01-17 ran `gate.fish --fast`; the hook activates only after `git config core.hooksPath .githooks`, once per clone. The gate was run by hand before the plan closed.

What would have caught it: a check that fails when the setting is unset, for instance in the preflight of `scripts/cluster/up_cluster.fish` or in the first line of `gate.fish`. None exists; the activation is written in `.githooks/pre-commit` and in Constitution Section 5.

Where the fix lives: not fixed. Whether to enforce it, or to set it in this checkout, is the user's decision.
