---
phase: quick-261221-jj8
plan: 01
subsystem: deploy
tags: [refinement-processor, jvm, gc-logging]
requires: []
provides:
  - "GC logging on stderr for every JVM in the refinement-processor Deployment's container"
affects: [refinement-processor, nonprod, prod]
tech-stack:
  added: []
  patterns: ["JVM options through JAVA_TOOL_OPTIONS on the manifest"]
key-files:
  created: []
  modified:
    - deploy/base/refinement-processor/deployment.yaml
key-decisions:
  - "Value is -Xlog:gc:stderr, not -Xlog:gc: spark-class reads its launcher JVM's stdout as the driver's command line"
  - "The upkeep CronJob, which runs the same image, is left without GC logging (plan decision)"
duration: "about 5 minutes (start time not recorded)"
completed: 2026-12-21
status: complete
actuals:
  tokens: 245   # chars/4 over the realized diff (git diff, 980 chars)
  tasks: 2
  commits: 1    # git rev-list --count f7936c14..HEAD
commits: 1
plan_head_before: f7936c14106e5816ba02aa9c5c0f03e3f7fe02e3
plan_head_after: 704dbfea0e47a933337a9761260237467950fa74
---

# Quick task 261221-jj8: GC logging for the refinement processor Summary

The processor's container now sets `JAVA_TOOL_OPTIONS=-Xlog:gc:stderr`, so its JVMs will log each
collection with pause and heap figures once the manifest is deployed. Nothing was pushed or deployed by
this task.

## Commit

- `704dbfea` chore(quick-261221-jj8): log the processor's garbage collections, on stderr, so heap
  pressure shows against uptime (one file, 5 lines added). The pre-commit `gate.fish --fast` ran and
  ended `gate: fast passed`.

## For the orchestrator

- **The debugger's next `nonprod:deploy` carries this change.** It deploys the working tree, and the
  manifest changed at about 14:13 CET on 2026-12-21. Its processor will then log GC lines. I did not
  check whether it has deployed since.
- **`services/refinement-processor/Dockerfile` is modified and uncommitted**: an experiment marked "nonprod
  only, not to be committed" (Spark 4.1.4 class). Not mine; left untouched.
- **Task 2's verify command exits 1**, only because of that file: it requires `deploy/` and `services/`
  to be clean. Its other conditions were run one by one and hold: the manifest is the only path changed
  outside `.planning/` since `f7936c14`, one commit, no remote branch contains HEAD.

## Checks

Render (`kustomize build`, count of the exact value on the processor container):

| Render | Count |
| --- | --- |
| `deploy/stacks/services` | 1 |
| `deploy/overlays/nonprod/3-services` | 1 |
| `deploy/overlays/prod/4-services` | 1 |

Image check, local `refinement-processor:dev` (built 2026-12-19, without the experiment), value taken from
prod's render:

- `java -version`: one `[info][gc] Using` line.
- `create_session(Settings())` under `--memory 2304m`: exit 0, `SESSION 100000`, 0 GC lines on stdout,
  70 on stderr, 14 s, `Picked up JAVA_TOOL_OPTIONS` twice (two JVMs). One run.

## Can GC logging on stdout disturb PySpark's JVM launch? (JJ8-05)

It could in principle, so the value sends the lines to stderr.

- Read in the image's `pyspark/bin/spark-class`: it runs a launcher JVM, echoes the stdout lines before a
  NUL byte, and takes every NUL-delimited field after it as the driver's command. `JAVA_TOOL_OPTIONS`
  reaches that launcher JVM.
- From the plan's runs (not repeated here): with `-Xlog:gc` on stdout a session started and counted rows;
  the launcher printed one `Using G1` line before the NUL and no GC pause.
- Residual: a launcher GC while it prints the command would have put a line inside the command. Not
  observed in any run. With stderr that path does not exist.

## Not run

- Processor test suite: per the plan's search, no test reads this manifest's env; no code or image changed.
- Browser specs: they need `mise run nonprod:deploy`, which this task was not allowed to run.
- **Nonprod try: owed before this commit is pushed** (Constitution: try a Kubernetes change on nonprod
  first).
- Log volume: not measured. The plan estimates a few MB a day against fluent-bit's 21 x 100 MB cap. Count
  lines per hour after the first nonprod deploy.
- Effect on prod's slowdown: nothing measured; this only makes GC visible.

## Review

`rushmore` Mode: Review over `704dbfea`, with the preset and the project's preferences, against
Constitution Section 1:

- 0 BLOCKER or ERROR findings.
- 1 warning-level item for you to accept or not: `EP-04`,
  `deploy/base/refinement-processor/deployment.yaml:38-39`. The comment states how Spark's launcher
  behaves; no test re-checks it and it is not marked prose-only. The rule's wording names dated claims and
  this one is undated, so it is borderline. A Spark change there would not break the deployment, because
  stderr stays safe either way.
- Judged, not a finding: GC lines are unstructured text on stderr, while Section 1's seam says service logs
  are structured lines on stdout. These are JVM diagnostics, not the service's log lines.
- Test rules (`EP-01`, `EP-11`, `EP-14` to `EP-16`, `X-02` to `X-08`): not judged, no test file touched.
- Names: `code-inventory` has no name rules for YAML and reported no new file or folder in the commit.

`review-comments`, diff scope against `704dbfea^`: the one new comment is `keep` (decision record,
observed tool behaviour). **Self-graded**: the skill asks for a separate grader subagent and this executor
has none. `verify` exits 1 for one pending unit, the debugger's Dockerfile comment at line 127, which was
left ungraded. `review-tests` does not apply.

## Reading the lines once deployed

Stored lines of container `refinement-processor`, stream `stderr`, containing `[info][gc]`. The leading
`[<n>s]` is that JVM's uptime. The launcher JVM adds its own `Using G1` line at each start.

## Push note

Nothing was pushed. A push of `main` releases to prod by itself, so it needs the user's word and the
nonprod try first.

## Deviations from Plan

No change to what was built. Two process differences: the comment review was self-graded (above), and the
commit ledger file was not written, so the base `f7936c14` is HEAD as read before the commit.

## Self-Check: PASSED

Commit `704dbfea` is an ancestor of HEAD and `deploy/base/refinement-processor/deployment.yaml` exists.
This covers those two claims; the Task 2 verify result is as reported above (exit 1).
