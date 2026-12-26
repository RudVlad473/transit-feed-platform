<!-- markdownlint-disable MD013 -->

# Compare the shared components with committed images, by Playwright on one machine

Status: accepted 2026-12-26. Phase 6 decision D-12, made by the user on 2026-12-17: shared components only, with Playwright's own comparison. Where the images come from and the settings are the run's of 2026-12-26.

## Context

A story's assertions name a few properties, so a changed radius or spacing of a primitive passes them. An image holds all of it, and images differ between font rasterisers.

## Considered Options

- **`toHaveScreenshot` of Playwright 1.65.1 over the built Storybook, images made and compared on this machine, by hand and in `gate:browser` (chosen).** Pros: no new package, account or remote image; the images are in the diff a reviewer reads. Cons: CI does not check looks, and a change of this machine's fonts or Chromium means new images.
- **The same in CI, inside Playwright's container.** Not taken: a check on every push, at the price of a remote image that needs the user's approval and images made only inside it.
- **The same on CI's plain runner.** Not taken: the images would have to come from a font rasteriser other than the one they are looked at with.
- **A hosted visual service (Chromatic and the like).** Not taken: an account, the images leave the machine, and the review happens outside the repository.
- **Vitest's own `toMatchScreenshot` in the story tests.** Not taken: the stories run inside `pnpm run test`, which CI runs, so the images would fail there or the assertion would need to be skipped in CI, and D-12 names Playwright's comparison.

## Decision

- One test for each story of `shared/ui`, read from the built Storybook's `index.json`, at 1440×900 and 390×844. A component of the page is not compared.
- `threshold: 0`, two device pixels per CSS pixel. Measured 2026-12-26 with the radius of a control raised from 3px to 5px: at one device pixel the filled button passed, since Playwright never counts an anti-aliased pixel. It was read once; no test re-checks it.
- A story with no image fails; `--update-snapshots` writes one.
- The images are in `services/console-client/visual/baselines/`; Playwright's failure images go to `test-results/`, which is ignored.
- `mise run dev:check-screenshots` runs it, and it is the first step of `gate.fish --browser`.

## Consequences

- A change confined to anti-aliased pixels, finer than the one measured, can still pass.
- A removed or renamed story leaves its images behind; nothing reports them.
- Moving it into CI means new images made where CI runs.

Sources:
- [Playwright, visual comparisons](https://playwright.dev/docs/test-snapshots) (primary-docs).
- `playwright-core` 1.65.1's comparator, `lib/coreBundle.js`, read 2026-12-26.
- [Vitest, visual regression testing](https://vitest.dev/guide/browser/visual-regression-testing) (primary-docs), read through Context7 2026-12-26.
