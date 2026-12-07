---
phase: 03-refinement-processor-live-path
plan: 01
subsystem: infra
tags: [pyspark, spark-4.1.3, kafka, avro, schema-registry, rocksdb, docker, k3d, uv-workspace]

requires:
  - phase: 01-event-log
    provides: raw topic and subject hfp.vehicle-position.v1, the Confluent-framed Avro schema, the registry scripts
  - phase: 02-feed-emulator-and-test-restructure
    provides: the approval-gate pattern, check_image_digests, the hardened-workload baseline
provides:
  - "refinement-processor uv workspace member with exact pins (pyspark 4.1.3, pandas 2.3.3, pyarrow 23.0.1, protobuf 6.33.5, prometheus-client 0.26.0)"
  - "refinement-processor:dev image: pruned and patched pyspark jar set plus Kafka and Avro connectors, every jar held by SHA-256"
  - "proof that PySpark runs as a hardened pod in the cluster on the pruned jar set: one report in, one Confluent-framed record with rule_version out"
  - "throwaway spike code under scripts/spikes/ that plan 02 reuses for the load run and then deletes"
affects: [03-02 SPIKE-06 measurement, refinement-processor implementation, gate image scan, .trivyignore.yaml]

actuals:
  tokens: 11600
  tasks: 3
  commits: 1
plan_head_before: 50f16aa441e8d72ac373b382f0285ac2dcbd137a
plan_head_after: 0f73e13c874830f85bd38eceb06d81b63da12843

tech-stack:
  added:
    - "pyspark 4.1.3 (PyPI sdist only), pandas 2.3.3, pyarrow 23.0.1, protobuf 6.33.5, prometheus-client 0.26.0"
    - "transitive: numpy 2.5.5, py4j 0.10.9.9, pytz 2026.6"
    - "40 Maven Central jars (jars.txt): Spark connectors 4.1.3, kafka-clients 3.9.2, commons-pool2 2.12.1, scala-parallel-collections 1.2.0, xz 1.10, snappy-java 1.1.10.9, jackson 2.21.7, netty 4.2.17.Final"
  patterns:
    - "jars fetched and verified by SHA-256 in a build stage (fetch_jars.py + jars.txt), only verified files reach the image"
    - "spike code lives in scripts/spikes/ and is deleted by the plan that closes the spike (as C-015)"

key-files:
  created:
    - services/refinement-processor/pyproject.toml
    - services/refinement-processor/Dockerfile
    - services/refinement-processor/jars.txt
    - services/refinement-processor/fetch_jars.py
    - scripts/spikes/live_cleaning_spike.fish
    - scripts/spikes/run_live_cleaning_job.py
    - scripts/spikes/replay_reports_to_topic.py
    - scripts/spikes/live-cleaning-spike.yaml
    - .planning/phases/03-refinement-processor-live-path/deferred-items.md
  modified:
    - pyproject.toml
    - uv.lock
    - .dockerignore
    - services/hfp-feed-ingest/Dockerfile
    - scripts/cluster/deploy/build_images.fish
    - scripts/checks/check_image_digests.py
    - scripts/checks/tests/test_check_image_digests.py

key-decisions:
  - "Jars are verified by fetch_jars.py in a build stage, not by ADD --checksum: the host Docker has no buildx, so its legacy builder rejects --checksum and --chmod"
  - "Every deleted or swapped jar of D-19 ran clean on first try: no deleted jar was needed and no swapped jar stopped the job, so nothing is kept back"
  - "scala-parallel-collections 1.2.0 and xz 1.10 are byte-identical to the jars pyspark ships, so adding them replaces a file with itself"

patterns-established:
  - "A first-party image needs the other uv workspace members' pyproject.toml in its build context"

requirements-completed: [SPIKE-06]

coverage:
  - id: D1
    description: "Every new package, jar and tool was approved by the user in words before anything installed it"
    requirement: SPIKE-06
    verification: []
    human_judgment: true
    rationale: "The approval is the user's reply to the Task 2 checkpoint; no test can assert it"
  - id: D2
    description: "refinement-processor:dev holds pyspark 4.1.3 with the unused jars deleted and patched jars swapped in by SHA-256"
    requirement: SPIKE-06
    verification:
      - kind: other
        ref: "fish scripts/cluster/deploy/build_images.fish hfp-feed-ingest refinement-processor (static-ok line of Task 3's first verify command)"
        status: pass
      - kind: unit
        ref: "scripts/checks/tests/test_check_image_digests.py#test_first_party_image_with_pull_policy_never_passes[refinement-processor]"
        status: pass
    human_judgment: false
  - id: D3
    description: "One report published to a spike topic comes out of a PySpark streaming query in a hardened pod as a Confluent-framed record carrying rule_version"
    requirement: SPIKE-06
    verification:
      - kind: e2e
        ref: "fish scripts/cluster/cluster.fish run -- fish scripts/spikes/live_cleaning_spike.fish one (prints spike-record-ok)"
        status: pass
    human_judgment: false

duration: 80min
completed: 2026-12-06
status: complete
---

# Phase 3 Plan 01: Pruned PySpark image and the one-report cluster spike Summary

**PySpark 4.1.3 on a pruned jar set (Hive, zookeeper and netty QUIC/HTTP3/DNS jars deleted, snappy, jackson and netty swapped to patch releases, Kafka and Avro connectors added by SHA-256) runs as a hardened pod in the cluster and turns one Position report into a Confluent-framed Avro record carrying `rule_version`.**

## Performance

- **Duration:** about 80 min for this continuation (Tasks 1 and 2 ran earlier and changed nothing in the repository)
- **Completed:** 2026-12-06T13:34:51Z
- **Tasks:** 3 of 3 (Task 1 read-only, Task 2 the blocking-human approval, Task 3 the tracer)
- **Files:** 16 changed in the one task commit (1,035 insertions, 10 deletions; 239 of the insertions are `uv.lock`)

## Accomplishments

- Approval recorded: the user answered "approved" to the Task 2 checkpoint for every item below, before anything was installed. `uv lock` (which runs the pyspark sdist's `setup.py`) added exactly the approved set and nothing else: numpy 2.5.5, pandas 2.3.3, prometheus-client 0.26.0, protobuf 6.33.5, py4j 0.10.9.9, pyarrow 23.0.1, pyspark 4.1.3, pytz 2026.6.
- `services/refinement-processor` is a uv workspace member with `name==version` pins; `uv lock --check` and `check_python_pins.py` pass.
- `refinement-processor:dev` builds (1.82 GB, 275 jars in the pyspark jar directory against 287 shipped). Listing it shows every jar of the delete list absent (derby, derbyshared, derbytools, libthrift, zookeeper, zookeeper-jute, both jline jars, every netty 4.2.7 jar including the HTTP/3, QUIC and DNS ones), `kafka-clients-3.9.2.jar`, `snappy-java-1.1.10.9.jar`, jackson core, databind, dataformat-yaml, datatype-jsr310 and module-scala at 2.21.7 (jackson-annotations stays 2.21), 27 netty jars at 4.2.17.Final, netty-tcnative unchanged, and the three Spark connectors at 4.1.3.
- The spike: `fish scripts/cluster/cluster.fish run -- fish scripts/spikes/live_cleaning_spike.fish one` printed `spike-record-ok`. The record read back with `kafka-avro-console-consumer` (the registry decoded it, so the 5-byte frame and schema id are right) was:
  `{"operator_id":"0022","vehicle_number":"01138", ... ,"latitude":{"double":60.180831},"longitude":{"double":24.843273}, ... ,"rule_version":1}`
  The job's own progress lines show the query started, batch 0 with 0 rows, and batch 1 with 1 input row and `kept: 1` (counters `duplicate`, `not_newer`, `repeated_position`, `impossible_jump` at 0).
- The pod ran as uid 10001 with a read-only root file system, all capabilities dropped, seccomp RuntimeDefault and no service account token, with `/tmp` and the checkpoint on emptyDirs, `--driver-memory 640m`, a 2Gi memory limit. The passwd entry added in the Dockerfile and `PYTHONPATH=/app` were enough: no start-up failure from Hadoop's login code, from the read-only file system or from the Python worker import path.
- Plan-level check results: `uv run pytest scripts/checks/tests/test_check_image_digests.py` 51 passed; `check_image_digests.py` checked 55 references; `uv lock --check`; `check_python_pins.py` checked 50 references; both images build; `hadolint` clean; the `static-ok` line printed.

## Approved coordinates, versions and SHA-256

PyPI (approved by the user, 2026-12-06): pyspark 4.1.3, pandas 2.3.3, pyarrow 23.0.1, protobuf 6.33.5, prometheus-client 0.26.0; transitives numpy 2.5.5, py4j 0.10.9.9, pytz 2026.6. The pyspark 4.1.3 sdist is held in `uv.lock` as `sha256:b600238e771e45618a58beaf9d63cfd9aa06f61ce193244cedf890a04a4409f7`.

Maven Central (approved, 40 jars). Each SHA-256 below was computed from my own download, and each download matched Central's `.sha1`; Central also publishes a `.sha256` for kafka-clients and xz, and those matched. All 40 URLs and values are in `services/refinement-processor/jars.txt`, which is what the build verifies. The eight non-netty, non-jackson entries:

| Jar | SHA-256 |
|-----|---------|
| spark-sql-kafka-0-10_2.13-4.1.3 | `cb31ffd9c8f5527dba061db8af671d295562092e4f3f5ff42fc249fab8a8fde6` |
| spark-avro_2.13-4.1.3 | `83f848dae53cfe511d61d81026c1b08321390b778684552f3ddaa44c02a77b9c` |
| spark-token-provider-kafka-0-10_2.13-4.1.3 | `0535a111d7d11b2859c0a0548d5c8d172c6925f9b8d041d0f0dd38ddc5a3497c` |
| kafka-clients-3.9.2 | `014b4ef36884478a932641818b080c36a8f8e2e92dc771e800c9d2694f4f83d8` |
| commons-pool2-2.12.1 | `5273c8bc8c0dca2211175c0d27efbd7228efae99689aac001a8e1ef8e872e9ef` |
| scala-parallel-collections_2.13-1.2.0 | `4eae6e68cf44e9f709970355590ae981883edf6484608d747376a56cbb285432` |
| xz-1.10 | `95c63c1a55b22dd6453890a419cc1a640f790bbf7d8ae82db1e30aefefb08888` |
| snappy-java-1.1.10.9 | `35228628442e4b9797681c7cbd3b26594f6da3379159dbd0cb07094ed3aece0d` |

jackson 2.21.7 (core, databind, dataformat-yaml, datatype-jsr310, module-scala_2.13: 5 jars) and netty 4.2.17.Final (27 jars: netty-all, buffer, codec, codec-base, codec-compression, codec-http, codec-http2, codec-marshalling, codec-protobuf, codec-socks, common, handler, handler-proxy, resolver, transport, transport-classes epoll/io_uring/kqueue, transport-native-unix-common, native-epoll and native-io_uring for linux aarch_64, riscv64 and x86_64, native-kqueue for osx aarch_64 and x86_64) are in `jars.txt`. ast-grep 0.45.3 (mise.toml, plan 05) is approved and not installed here. No new image is pulled.

## Task Commits

1. **Task 1: Re-resolve every new package, jar and tool** - no commit (read-only)
2. **Task 2: The user approves** - no commit (checkpoint, answered "approved")
3. **Task 3: End-to-end one report through PySpark in the cluster** - `0f73e13` (feat)

**Plan metadata:** recorded by the commit that adds this file.

## Files Created/Modified

- `services/refinement-processor/pyproject.toml` - exact pins; `package = false`
- `services/refinement-processor/Dockerfile` - jre, jars, build and runtime stages; jar deletion and swap; passwd entry for uid 10001; `project.toml` copied
- `services/refinement-processor/jars.txt`, `fetch_jars.py` - the 40 verified jars and the script that downloads them against their SHA-256
- `pyproject.toml`, `uv.lock` - workspace member, `refinement_processor` as known-first-party, 239 lock lines
- `services/hfp-feed-ingest/Dockerfile` - copies the other member's `pyproject.toml`
- `scripts/cluster/deploy/build_images.fish`, `.dockerignore` - the processor is built by default; its tests are excluded from the context
- `scripts/checks/check_image_digests.py` and its test - `refinement-processor` joins the first-party exemption
- `scripts/spikes/*` - throwaway runner, Spark job, replay script, pod manifest (plan 02 deletes them)
- `.planning/phases/03-refinement-processor-live-path/deferred-items.md` - two out-of-scope findings

## Decisions Made

- Verify the jars in a build stage with a small Python script rather than `ADD --checksum` (see Deviation 1). The manifest is also the single place a later plan edits to change a jar.
- No jar is kept back: every jar D-19 deletes or swaps was deleted or swapped in the image that ran, and the job started and produced its record. This is one report, not a load, so a jar that only a longer or busier run touches would not have shown up; plan 02's run is the next evidence.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `ADD --checksum` cannot be used on this host**
- **Found during:** Task 3 (first image build)
- **Issue:** the Docker on this machine has no buildx, so `docker build` uses the legacy builder, which stops at `ADD --chmod=...`: "the --chmod option requires BuildKit" (`--checksum` needs BuildKit too). The plan's T-03-01 mitigation named `ADD --checksum=sha256:`.
- **Fix:** a `jars` build stage runs `fetch_jars.py`, which downloads each jar of `jars.txt`, refuses any URL outside `https://repo1.maven.org/maven2/` and any download whose SHA-256 differs, and only then writes the file; the runtime stage copies `/jars/`. The threat's mitigation (a pinned SHA-256 per jar, the value the user approved) holds and the Dockerfile builds on both builders. I did not install buildx: it is a new tool nobody approved.
- **Files modified:** `services/refinement-processor/Dockerfile`, `services/refinement-processor/jars.txt`, `services/refinement-processor/fetch_jars.py`
- **Verification:** image built; the jar listing above; `hadolint` clean.
- **Committed in:** `0f73e13`

**2. [Rule 1 - Bug] The spike script hung on a backgrounded fish function**
- **Found during:** Task 3 (first run of `one`, which sat for 20 minutes with no output)
- **Issue:** `kc port-forward ... &` backgrounds a fish function, and fish did not return from it, so the script stopped at its first registry call and left a port-forward behind (found with `fish_trace=1`).
- **Fix:** the port-forward is the external `kubectl` command, as `registry_subjects.fish` does; the `curl` calls got `-m` timeouts.
- **Files modified:** `scripts/spikes/live_cleaning_spike.fish`
- **Verification:** `clean` returned at once with no port-forward left; `one` then ran to `spike-record-ok`.
- **Committed in:** `0f73e13`

**3. [Rule 3 - Blocking] hadolint DL3003 on `cd` in a `RUN`**
- **Found during:** Task 3 (gate `hadolint` step, run early by hand)
- **Fix:** `WORKDIR` into the jar directory for the `rm`, then back to `/app`.
- **Files modified:** `services/refinement-processor/Dockerfile`
- **Committed in:** `0f73e13`

**4. The ingest's `COPY` line was added without first seeing the build fail**
- **Found during:** Task 3, step 4
- **Issue:** the plan says to add the other member's `pyproject.toml` to the ingest Dockerfile "if `uv sync` in it fails". I added it to both Dockerfiles up front, because the root workspace now lists both members, and did not build the ingest without it. I did not verify that the build would have failed.
- **Files modified:** `services/hfp-feed-ingest/Dockerfile`

---

**Total deviations:** 4 (2 blocking fixes, 1 bug, 1 unverified precaution)
**Impact on plan:** none on scope; Deviation 1 changes how T-03-01 is met, not what it guarantees.

## Issues Encountered

- `gate.fish --fast` exits 1: only the `ruff` step fails, on `ruff format --check .` for the Python blocks in two committed planning documents (`03-PATTERNS.md`, `03-RESEARCH.md`). Neither was touched by this plan and `ruff check .` passes; logged in `deferred-items.md`. Every other step (mypy, import-linter, tsc, eslint, prettier, gitleaks, uv-lock, python-pins, image-digests, workload-*, event-log-registry, promtool, hadolint, actionlint, trivy-config) printed PASS.
- Not run: `gate.fish --images` (the Trivy scan of the built image). Plan 02 and the `.trivyignore.yaml` entries for the shaded jars come before that scan is expected to pass; the jar set in this image is the one that scan will read.
- One cgroup reading was taken from the spike pod after the single report: `memory.peak` 1,050,140,672 bytes (about 1.05 GB, 10^9 bytes). It is not the SPIKE-06 figure: one report, no load, a JVM that has just started, page cache included, a single reading. I report it only so nobody mistakes the pod's size for a measurement. D-10, D-11 and the latency figure are plan 02's.

## User Setup Required

None - no external service configuration required.

## Known Stubs

None. The spike job skips the schema-id check on the 5-byte header and carries a literal `rule_version` of 1; both are stated in its docstring and the processor proper (a later plan) replaces the job.

## Next Phase Readiness

- Plan 02 can run `live_cleaning_spike.fish` and the replay script at 1,200 reports/s on this image and path; `clean` leaves the cluster as it was (the pod, ConfigMap, topics and subjects were removed after the run, and the cluster hold I opened was closed).
- The replay script reads the recording from standard input and runs through `kubectl exec` in the live ingest pod; at load it should use its own pod (`data/` is in `.dockerignore`, so the recording cannot be baked into an image).
- A heavy `kafka-avro-console-consumer` inside the registry's 512 Mi container worked with `-Xmx64m` once; a longer read may need a different place to run.
- The `gate.fish` ruff failure above blocks a green `--fast` until those two documents are reformatted.

## Self-Check: PASSED

- Files: `services/refinement-processor/{pyproject.toml,Dockerfile,jars.txt,fetch_jars.py}` and `scripts/spikes/{live_cleaning_spike.fish,run_live_cleaning_job.py,replay_reports_to_topic.py,live-cleaning-spike.yaml}` all exist on disk.
- Commit `0f73e13` is an ancestor of HEAD; `git rev-list --count 50f16aa..0f73e13` is 1.

---
*Phase: 03-refinement-processor-live-path*
*Completed: 2026-12-06*

## Review warnings (rushmore review, phase 03, partial coverage: about 100 of 216 files)

- W16: `.dockerignore` excludes `**/data`, `**/docs`, `**/deploy` and `**/tests` at any depth, which can hide source as the `out/` ignore rule did.
