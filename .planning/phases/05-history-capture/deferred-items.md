## Deferred Items

- Editor files are untracked and not ignored: `.project`, `.settings/`, and `services/console-server/{.classpath,.factorypath,.project,.settings/,bin/}`
  status: resolved (2026-12-13, ignored in `.gitignore`)
  **What:** found by plan 05-03. They clutter `git status`, and the `review-comments` diff scan stops on them because they have no bucket, so comments had to be graded by hand. A `.gitignore` entry would settle it.
- `mise run gate:remote-images` fails on four images that plan 05-05 did not touch: Schema Registry 8.4.1 (8 HIGH), Strimzi Kafka 1.3.1 (10 HIGH, plus 1 in its Kafka exporter), Strimzi operator 1.3.1 (10 HIGH), Fluent Bit 5.2.1 (1 HIGH)
  status: open
  **What:** found by plan 05-05 on 2026-12-14. The ids in that run: CVE-2026-107494, -116591, -124709, -124851, -136270, -82049. All have a fix listed. The Flipt image has no finding left. Each needs a pin bump (a new approval) or an accepted entry, which is the user's call. The scheduled scan workflow would fail on the same findings.
