## Deferred Items

- A non-UTF-8 MQTT topic can still raise out of the ingest's message callback
  status: resolved
  **Resolved:** 2026-12-05. `MqttFeed` catches the error, drops the message and logs
  `parse_failure` with reason `invalid_topic`; `adapters/tests/test_mqtt_feed.py` failed before the
  fix. The project's Mosquitto image disconnects a publisher of such a topic and relays nothing
  (probed the same day); HSL's broker was not probed. The text below is the finding as it was.
  **What:** `adapters/mqtt_feed.py`, `handle_message`, reads `message.topic`; paho-mqtt 2.2.0
  decodes it there, and a `MQTTMessage` with the topic `b"/hfp/\xff"` raised `UnicodeDecodeError`
  (probed, plan 02-04). paho's `_handle_on_message` catches that error for its own filter matching
  and still calls `on_message`.
  **Not verified:** whether the process then ends (research read paho's `suppress_exceptions` default
  as re-raising), and whether HSL's broker or Mosquitto would relay such a topic at all.
  **Why left:** D-09 is narrow (integers and timestamps), and the properties start at
  `ingest_message`, behind the adapter.

- The Strimzi cluster operator keeps restarting on the local cluster
  status: open
  **What:** `strimzi-cluster-operator` went from 11 restarts (end of plan 02-16; 8 after 02-01) to 16
  during plan 02-05, across many pause and unpause cycles. The two exits read had code 1 and a log
  ending in the shutdown hook. In the plan's second deploy, stage 4 waited 154 s for its rollout.
  **Not verified:** the cause, and whether the unpause is what triggers it.
  **Why left:** nothing plan 02-05 changed touches the operator.
  **Plan 02-07:** 18 restarts at the first reading and 24 at the later one, `CrashLoopBackOff` at
  two of three readings. `schema-registry` had restarted once by then (cause not read).
  **Plan 02-08:** after a stopped cluster was started, the Kafka resource and its StrimziPodSet still
  reported Ready with no `hsl-dual-0` pod, and the pod was created only about five minutes after the
  operator's informers synced (up_cluster stage 6 took 344 s). 4 restarts at the last reading.
  **Not verified:** that the operator's 300 s operation timeout is what delayed it.
  **Plan 02-15:** 13 restarts and not ready at the final reading, 13 s after an unpause.

- The browser tests' end-offset read can come back empty on a loaded host
  status: open
  **What:** `tests/browser/event-log.ts`, `readEndOffset`: `kafka-get-offsets.sh` exited 0 with
  nothing on stdout once (plan 02-07, the first run after a 325 s deploy), which failed the burst
  spec before it published anything. The helper now puts the tool's stderr in the error.
  **Not verified:** the cause; the stderr of that failure was thrown away.
  **Why left:** seen once, and a retry would be a guess until the stderr of a second case is read.

- `tests/browser` no longer passes a type check
  status: open
  **What:** the helpers import `node:` modules and the config reads `process.env`, and
  `@types/node` is not installed, so `tsc6 --noEmit` reports TS2591. It passed before plan 02-07.
  ESLint (the gate step) passes and Playwright runs the files.
  **Why left:** plan 02-07 installs no package (T-02-SC). The fix is `@types/node` pinned to
  Node 24 with `"types": ["node"]`, and no gate step type-checks this project either way.

- Constitution Section 1 and 2 do not know the `@emulator` specs
  status: resolved
  **What:** the Browser end-to-end test row says every title carries `@live` and runs against the
  live feed. `@emulator` specs run in test mode through `run_stack_tests.fish`, and a plain
  `playwright test` leaves them out unless `FEED_TEST_MODE=1`.
  **Resolved:** plan 02-11 rewrote the row, the same row of the entity router and Section 2.

- The schema compatibility check compares nothing on a push run
  status: resolved
  **Fixed:** the user chose the tip before the push; `gate.yml` now sets the baseline on push too.
  **What it was:** `gate.yml` set `SCHEMA_BASELINE_REF` only on a pull request. On a push the baseline was
  `HEAD`, the committed schema itself, so a breaking change pushed without a pull request passes.
  Seen in plan 02-10: with a baseline commit that already held a required field without a default,
  `check_schema_compat.fish` exited 0. The thin-path workflow set its baseline the same way.
  **Not verified:** no workflow run on GitHub.
  **Why left:** plan 02-10 asks for the pull request's merge base only. A push baseline (the commit
  before the push, `github.event.before`, which is all zeros for a new branch) is the user's choice.

- The image scan finds nothing to examine in `console-client:dev`
  status: open
  **What:** `trivy image --scanners vuln,secret console-client:dev` gave `Results: []` and no OS
  (final stage `busybox`), so its pass in `--images` and `--scan` says nothing about
  vulnerabilities in that image.
  **Not verified:** whether another scanner or an SBOM would see the busybox binary.
  **Why left:** predates plan 02-10; changing the base image or the scanner is its own decision.

- The remote image scan fails on three third-party images
  status: resolved
  **Resolved:** 2026-12-05, user decision: the three findings are accepted in `.trivyignore.yaml`
  until 2027-05-27 and `gate.fish --remote-images` exits 0. The pinned tags still resolved to the
  pinned digests. Strimzi's unreleased `latest` builds of 2026-12-04 had no CVE-2026-120194; no pin
  was changed. The text below is the finding as it was.
  **What:** `gate.fish --remote-images` exit 1 on 2026-12-04 (plan 02-15). `fluent-bit:5.2.1`:
  `libssl3t64` CVE-2026-107494 and CVE-2026-124709 (HIGH, fixed in Debian `3.5.10-1~deb13u1`).
  `strimzi/kafka:1.3.1-kafka-4.3.2` and `strimzi/operator:1.3.1`: `json-glib` CVE-2026-120194 (HIGH,
  fixed in `1.6.6-1.el9_9.1`). `--scan` runs the same step, so `supply-chain.yml` would fail too.
  **Checked:** each pinned tag still resolves to its pinned digest, and `gh release list` showed no
  Strimzi release after 1.3.1 and no Fluent Bit release after 5.2.1.
  **Not verified:** whether a registry holds a rebuilt image under another tag, and whether the
  flaws are reachable here.
  **Why left:** no published artifact to bump to was found; an accepted finding is the user's
  decision, and ADR-tech-0013 names the Strimzi version.

- The buildings' live check can pass on the basemap's requests alone
  status: open
  **What:** `cluster-smoke.spec.ts`, "deck.gl draws the buildings from the tile origin", says the dark
  style names `backup_planet`, so a `/planet` request is deck.gl's. On 2026-12-04 `styles/dark` named
  `https://tiles.openfreemap.org/planet`, the building layer's own TileJSON, so the basemap alone
  can satisfy it. The "bundled worker" case's tile count includes the basemap's requests too.
  **Why left:** the follow-up to plan 02-15 was limited to the refetch case.

- A building-tile browser case fails, counting requests the building layer did not make
  status: resolved (2026-12-04, follow-up to plan 02-15; see 02-15-SUMMARY.md, which also replaces the
  inference and the "Not verified" lines below)
  **What:** `tests/browser/cluster-smoke.spec.ts`, "a building tile already received is not requested
  again": 63 repeats on both attempts of the plan 02-15 live run, 62 on a third, instrumented run.
  In that run the page thread made 34 tile fetches for 34 distinct URLs, while Playwright saw 118
  requests for 55 URLs. The building layer fetches on the page thread, so the repeats come from a
  worker; the basemap's MapLibre worker is the only other reader of that tile path (inferred, the
  requester was not read). The repeats were served from the HTTP cache (0 bytes transferred).
  **Not verified:** why it passed on 2026-11-29 (quick task 261129-vc8: 12 passed), and whether it
  fails on the code of that day. Phase 2 changed neither `console-client` behaviour nor this case.
  **Proposed:** make `watchBuildingTiles` count page-thread requests only, then show it red on an
  image without `maxCacheSize`.
  **Why left:** it changes what an earlier test measures, with its history unexplained.

- The stack run failed once on a host out of memory
  status: open
  **What:** first run of plan 02-15: 2 passed, 3 failed in 18.3 min. The port-forward to the test
  broker printed `lost connection to pod` during the third spec, and the next two could not publish;
  the third failed on `kafka-get-offsets.sh`. No assertion failed. `atop` at 18:35: swap full,
  memory pressure full 60%, load average 125 on 4 CPUs. The second run, after `./gradlew --stop` and
  once pressure had settled, passed 5 of 5 in 2.8 min.
  **Not verified:** which processes caused the pressure. The Gradle daemon left by `gate --full`
  (520 MB) and another project's containers were running.
  **Why left:** `with_test_broker.fish` does not restart a lost port-forward, and nothing in the stack
  scripts checks free memory before a run.

- The last pushed commit's workflows failed on GitHub
  status: open
  **What:** `gh run list` on 2026-12-04: `gate` and `thin-path-e2e` both `failure` for the push of
  2026-11-30; nothing was pushed since. The README's badge shows that run.
  **Not verified:** the cause; the logs were not read.
  **Why left:** outside plan 02-15, which does not push.

- Records that were already stale before plan 02-11
  status: resolved
  **Resolved:** plan 02-15 replaced the README's plan-01-15, plan-01-16 and open-plan statements and the
  Constitution's "no `*IT` file" text. The README no longer held the "show it fails" statement.
  **What:** `README.md` says every new test is proven red by flipping a line of production code (the
  rule left `CLAUDE.md` in `2a13845`), that the compatibility check "lands in plan 01-15", that the
  one-command cluster start "is not finished", and lists plans 01-15 to 01-17 as open. The
  Constitution's Java integration test row says no `*IT` file exists, and `VehiclePositionConsumerIT`
  does since plan 02-07.
  **Why left:** plan 02-11 rewrites what removing the suite made false. Plan 02-15 updates the
  README and the Constitution, but its text does not name these README statements.
