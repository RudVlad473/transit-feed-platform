# Phase 06.2: deferred items

Seen while executing, outside the scope of the plan that saw them. Nothing here was fixed.

| Seen in | Item | Evidence |
| --- | --- | --- |
| 06.2-01 | `gate (other)` failed once because kubeconform could not download a Strimzi schema from raw.githubusercontent.com | Run 51998745161 on `4fb994a2`; the same tree passed on `9cbb152b` |
| 06.2-03 | The same download failure again, for four of the workload checks | Job `gate (other)` of run 52044470602 on `376da455`; green on a rerun of that job |
| 06.2-01 | `test_history_reader_integration.py` is flaky: `test_a_past_moment_holds_the_running_and_the_ended_halt` answered 404 on two of four runs, `..._holds_the_points_the_live_path_kept` on one of them | Job `processor-integration 3/3` of runs 51998745161 (`4fb994a2`) and 52003749992 (`1cd06983`); green on `9cbb152b` and `b729088e`. No file of refinement-processor had changed. The cause was not looked for |
| 06.2-04 | One request in the rollout gets a 502 when `console-server`'s pod is replaced | Nonprod at 04:13:26 on 2026-12-27; prod at 03:33:55 in 06.2-03. The cause was not looked for |
| 06.2-04 | `README.md`'s "History" row says the history is "not built yet", while its first section describes it as working | Read while editing the table's Console and Runtime rows |
| 06.2-01 | Nonprod's `/api/v1/snapshots:lookup` answered 503 twice on a test feed that had been quiet, and the page said the history was not answering yet | First headless look on 2026-12-26; 200 on the second look with vehicles publishing. Perhaps the intended refusal of `a5647c08` (no look-ahead recorded yet); not verified |
| 06.2-05 | `pnpm --dir services/console-client run test` failed once on three story files with "Failed to fetch dynamically imported module" (no test failed: 734 passed) | `build/0605-client-test.log`; the next run, on the same tree, passed with 747 tests in 91 files. The cause was not looked for |
