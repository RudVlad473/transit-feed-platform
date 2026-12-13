## Deferred Items

- Editor files are untracked and not ignored: `.project`, `.settings/`, and `services/console-server/{.classpath,.factorypath,.project,.settings/,bin/}`
  status: resolved (2026-12-13, ignored in `.gitignore`)
  **What:** found by plan 05-03. They clutter `git status`, and the `review-comments` diff scan stops on them because they have no bucket, so comments had to be graded by hand. A `.gitignore` entry would settle it.
