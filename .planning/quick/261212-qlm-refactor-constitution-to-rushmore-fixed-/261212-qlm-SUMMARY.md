---
phase: quick-261212-qlm
plan: 01
status: complete
---

# Quick task 261212-qlm: Constitution to the rushmore fixed outline

Planner and executor steps were done by one agent; a separate reader did the second pass.

## Result

| Measure | Before | After |
| --- | --- | --- |
| Constitution lines | 372 | 406 |
| Constitution bytes | 93,933 | 34,474 |
| `check_outline.py` findings | 190 | 0 |

## Merged naming rows: 29 differing, 3 absent

"Router" and "Constitution" name the side whose wording the Router now carries.

| Row | Choice |
| --- | --- |
| Java message outcome, Metric name | Router ("see Notes") |
| Python domain type, Pydantic model | Router: `PascalCase` and ruff `N801` (`N` is selected in `pyproject.toml`) |
| Python port, React component, React hook | Router (the longer Enforcement cell) |
| Git hook, Python adapter module | Router (the superset) |
| Scenario file, Java property test, Console test file | Router |
| Python module (any Role), TypeScript constant object | Router (stricter convention and a real check) |
| SSE emitter component | Router (class-qualified ArchUnit name) |
| REST controller | Constitution: the Router named a test that does not exist |
| pnpm settings file, Python property test file | Constitution (superset) |
| Java unit or topology test, Java integration test | Constitution (superset) |
| Python integration test | Constitution (keeps the `allow_hosts` exception) |
| Browser stack spec, Test case name | Constitution (superset) |
| Script, Fish script | Constitution (superset) |
| Check script function | Constitution's convention; two Fish script cells moved back to their row |
| Check script | Constitution's convention (a violating and a clean run; no test file); Enforcement is the Router's gate steps plus "naming is review-only" |
| TypeScript message type | Merged: "each message schema" (server-time has a `.d.ts`), plus the script name |
| Browser end-to-end test | Merged convention (saved-files path and no-outside-host rule); Router's Enforcement |
| TypeScript function, Browser probe, Staleness and Stage age | Absent from the Router: added |

Outside the 29: the Servlet filter row said "the same rule as the REST controller", which the
controller rule does not cover; it now names `filter_withWrongSuffixOrPackage_failsTheBuild`.
The Fish script row's "Section 6" now reads "Constitution Section 6".

## Where each removed passage went

Line numbers are those of `git show HEAD:docs/engineering-practices/CONSTITUTION.md`.

| Old lines | Passage | Now |
| --- | --- | --- |
| 6, 8 | preamble | preamble, split in shorter paragraphs |
| 18 | service and directory layout | Section 1 Layering |
| 20 | layering rule | Section 1 Layering; preset paths and phase decisions in `LAYOUT.md` |
| 22-29 | seams | Section 1 Seams; the ECS decision in `LAYOUT.md` |
| 33 | role word rules | Section 1 Role words |
| 70-200 | naming, identifier-family and glossary tables | the Router |
| 220 | images, browser specs, root pytest | Section 2 Setup; `testpaths` reason in `TESTING.md` |
| 222-230 | seeds and replay table | `TESTING.md` "Replaying a random run"; Section 2 Rigor |
| 232-236 | generated-test rules | Section 2 Rigor |
| 238 | tiers | Section 2 Tiers; the ADR amendment date in `TESTING.md` |
| 239 | placement and four-layer layout | Section 2 Layout; preset path in `TESTING.md` |
| 240-241 | rigor, coverage | Section 2 Rigor |
| 242-247 | edit-run loop | Section 2 Running; commands and log paths in `TESTING.md` |
| 248-249 | frame-time measurement | Section 2 Running; `PERFORMANCE.md` |
| 250 | how a change is verified | `TESTING.md` "Verifying a change", linked from Section 2 Rigor |
| 275-283 | style rules and comment policy | Section 3 Choices, Comments, Totality, Toolchain |
| 294-301 | secrets and scanner policy | Section 4; override detail and jar exception in `SECURITY.md` |
| 302 | adopting a new version | `SECURITY.md` "Adopting a new version" |
| 303-305 | base images, mosquitto, busybox | Section 4 |
| 306 | adding a remote image | `SECURITY.md` "Adding a remote image" |
| 307 | images the scan does not see | `SECURITY.md` |
| 309 | least privilege and server | Section 4 Hardening; exceptions and incident accounts in `SECURITY.md` |
| 319 | hook, CI, plan checks | Section 5 Gates |
| 321 | gate modes | `GATE.md`; Section 5 Gates |
| 323-325 | existing tool before script, review | Section 5 Tooling and Review; the user's quote in `GATE.md` |
| 335-337 | cluster and deploy | Section 6 Steps and Cautions; `NONPROD.md` |
| 339 | known limits | `NONPROD.md` "Known limits"; Section 6 Cautions |
| 343-346 | naming and grouping | Section 6 Conventions |
| 348-350 | using the cluster, test mode | `NONPROD.md` "Using it"; Section 6 |
| 354-372 | How to Maintain | same section, long bullets split |

Repointed: comments in `shared/base/eslint.ts` and `feed_payload.py`, two description strings in
`contracts/event-log.json`, and one sentence in `PERFORMANCE.md`.

"Strimzi runs Kafka, plain YAML with Kustomize overlays, one Dockerfile per service" (old line
335) is a bullet under Section 6 Conventions.

## Second pass

A separate Sonnet reader compared all 372 old lines with the new files. It reported, and this
change fixed:

- the "new code routes through the seams rather than reimplementing them" rule was gone;
- "a pin or" was dropped from the `cluster.fish` maintenance trigger;
- the `apt` exception said "the two Python processors" instead of naming the two services;
- "replay with it", "empirically" and "pytest and JUnit both" were dropped;
- "which no tool holds" covered one of the three generated-test rules;
- the Check script row carried the looser of its two wordings;
- two wrong cross-references, a misplaced paragraph, and the `feed_payload.py` pointer.

Kept although the reader listed it as new: the Naming rows bullet, which the outline requires.

The fixes were checked by re-running the outline, token and link checks, not by a second reader.

## How to check nothing was lost

1. `git show HEAD:docs/engineering-practices/CONSTITUTION.md` against the table above.
2. All 6 Command blocks are byte-equal to `HEAD`.
3. Every `C-`, `D-`, `EP-`, `PQ-` and ADR id and every number of the old file (Command blocks
   aside) occurs in the new files; of 656 code spans, 8 differed only in path form, and the one
   dropped fact among them (`testpaths`) was restored.

## Left as they were

- The Router's table cells are long; the rushmore check reads only the Constitution.
- Section 5 has no `Ignore files` bullet: the old file had none, and this task adds no rule.
