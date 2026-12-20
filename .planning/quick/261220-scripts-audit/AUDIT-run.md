# Scripts audit, "run" half: cluster/, feed/, server/, generate/, dev/

2026-12-20. `scripts/checks/` is audited separately. Read-only: nothing was run against netcup-hsl, no
file but this one was changed, no container test ran.

## Summary

- In scope: **2,977 lines** of non-test code (cluster 1,842, feed 818, server 181, generate 95, dev 41).
  Plus 245 test lines and a 69-line scenario JSON.
- Realistic result: **about 2,000 lines** (about 1,000 removed, about 70 lines of YAML/config added).
  About 1,920 if `run-upkeep` is deleted. The estimates are from reading the code; nothing was prototyped.
- About 430 lines go by deleting one-off tools, with no live system touched.
- No external tool is worth adopting here. The gains are deletions and features already in the repo.
- Most of `cluster/` stays: it sequences a deploy to a remote single-node cluster and probes it end to end.

## Findings on the way

1. `scripts/feed/scenarios/burst-with-duplicates.json`: no code, test or task names it (searched the tracked
   files outside `.planning/`; the browser suite generates its scenarios).
2. `measure_ingest_threads.py` needs `/proc` of the cluster's host plus `../../project.toml`. No script puts
   the repository on the server (not checked on the server itself), and `PERFORMANCE.md` records it as taken
   on the deleted local cluster and "not tried" elsewhere.
3. `front_proxy.fish` rejects Docker Compose because "compose is not on netcup-hsl". Compose is a client
   plugin: with `DOCKER_HOST=ssh://` (which `deploy.fish` already uses for Skaffold) it runs from this machine,
   where Compose 2.40.3 is installed.
4. The history table bucket is created twice in two ways: `create_history_bucket` (nonprod, fish) and a
   `postStart` hook in `deploy/overlays/prod/2-platform/kustomization.yaml`.
5. Schema registration is done twice: `registry_subjects.fish` (nonprod) and `deploy/base/schema-registration`
   (prod's Job).
6. `sample_hfp.py` pins paho-mqtt 2.1.0, `publish_scenario.py` 2.2.0.

## Verdicts

Line counts are `wc -l` (functions counted `function`..`end`). "Callers" are from a search of tracked files.

### cluster/ entry points and shared

| File / job | Lines | Called by | Verdict |
| --- | --- | --- | --- |
| `cluster.fish` dispatch, usage | 83 | `nonprod:*`, `browser:*`, `probe:look`, `feed:publish` tasks; `gate.fish` | KEEP. Constitution: one entry point with subcommands. |
| `prod.fish` | 35 | `prod:bootstrap` | KEEP (same rule). |
| `command_line.fish`: `ensure_tools` (12), `require_tools` (8) | 39 | both entry points | NATIVE: `mise run` / `mise exec` already puts the pinned tools on PATH. Delete both; `gate.fish`'s two direct calls must then run under mise (they already need `yq`). About -22. |
| `deploy/stages.fish` banners and timing | 35 | `deploy.fish`, `prod_bootstrap.fish` | Trim to a 5-line `stage` function (a timestamped header). The duration table is a convenience. `mise run --timings` times tasks, not stages inside one (not verified against docs). About -27. |
| `deploy/waits.fish` `wait_or_dump` | 21 | `deploy.fish` | KEEP. `kubectl wait`/`rollout status` print no diagnosis. Skaffold status check covers Pods, Deployments, StatefulSets (and Cloud Run), not the `Kafka`/`KafkaTopic` resources ([docs](https://skaffold.dev/docs/status-check/)). |
| `deploy/build_images.fish` | 43 | `image:build`, `gate.fish`, `publish.fish`; named by `containers.py` | KEEP. `docker buildx bake` or `skaffold build` could build the list, but need a second image list or tag rewriting for `:dev`. Saving near zero. |

### cluster/lifecycle/deploy.fish (199)

| Job | Lines | Verdict |
| --- | --- | --- |
| `create_history_bucket` + stage 7 | ~15 | NATIVE: move prod's `postStart` hook (Kubernetes lifecycle hook) into `deploy/stacks/platform` or a component. Provable: `kustomize build` of prod's platform stage unchanged; nonprod deploy. |
| `ingest_names_broker` | 14 | KEEP. It is the check that test mode is real (silent, expensive failure). |
| `wait_for_test_ingest` | 13 | DELETE: same loop as `wait_healthy` in `health.fish`; source and call that. |
| operator/platform/front stages: `kustomize \| kubectl` + `pipestatus` check, x3 | ~25 | Fold into one 6-line function. `kubectl apply -k` is not an equal swap: kubectl 1.36.6 bundles Kustomize 5.8.1, the pin is 5.8.3. About -15. |
| lock re-exec, preflight, waits, Skaffold run, flag, state print | rest | KEEP. Ordering CRDs, platform, schemas, services across a remote cluster. |
| Alternative for all the apply/wait stages | | EXTERNAL-in-repo: **Flux on nonprod** (`flux push artifact` of a local render + `Kustomization` `dependsOn`/`wait`), as prod does. Would remove maybe 80-100 lines of staging but adds controllers to an 8 GiB node, a second manifest tree and a digest hand-off from Skaffold. Not recommended; not prototyped. |

### cluster/lifecycle, others

| File / job | Lines | Called by | Verdict |
| --- | --- | --- | --- |
| `deploy/registry_subjects.fish` | 48 | `deploy.fish` | NATIVE: reuse `deploy/base/schema-registration` (the Job prod runs) in nonprod's services stage, so Skaffold sets its image. About -53. Costs: a Job's template is immutable, so delete it before each deploy or use Skaffold `--force` (effect not verified); services start before subjects exist and must retry; `--no-baseline` semantics on a registry that reboots empty. `schema_registry.py` stays. Nonprod. |
| `lifecycle/health.fish` (warm-up report, stream probe, wait) | 75 | `run`, `deploy` | KEEP. An end-to-end probe no `kubectl wait` or readiness probe gives (a stopped processor stayed green before). |
| `lifecycle/run.fish`: lock, clock check (16), flag refusal (15), broker forward, log dump | 131 | `nonprod:run` | KEEP. Guards against test data on the live feed and against clock skew. Only the forward could become a `systemd-run --user --scope`; no real saving. |
| `lifecycle/state.fish`: ports from `project.toml`, `flock` wrapper | 65 | all | KEEP. Already native `flock`. The four per-command re-exec blocks could become one in `cluster.fish` (about -12). |
| `lifecycle/tunnel.fish`: tunnel | ~65 of 121 | all | NATIVE (OpenSSH): a repo `ssh_config` (`Include ~/.ssh/config`, `LocalForward` x4, `ControlPath`, `ControlPersist no`, `ExitOnForwardFailure yes`, `ServerAliveInterval`) used with `ssh -F`. Loses the "which container holds the port" message; ssh's own "address already in use" remains. Ports are then written twice (`project.toml` and the config) unless passed as `-L`. About -30. Provable locally + nonprod. |
| `tunnel.fish`: Flipt page forward with PID file, `setsid`, log | ~55 of 121 | `open`, `close` | NATIVE (systemd): `systemd-run --user --unit=hsl-flag-forward kubectl port-forward ...`, `systemctl --user stop/is-active`. The user manager runs here (`degraded`, so check the failed units first). About -35. Keep the `curl` liveness check. |
| `lifecycle/k3d_cluster.fish`: create | 9 | `deploy`, `bootstrap` | Already native (`k3d cluster create --config`). KEEP. |
| `k3d_cluster.fish`: memory and swap cap | 35 | same | KEEP. k3d has `--servers-memory` but no swap cap; the meminfo rewrite has no native form (per the file; k3d docs not re-checked). |
| `k3d_cluster.fish`: kubeconfig context (`write_k3d_context`, `_embed_...`) | 37 | same | NATIVE (kubectl): `k3d kubeconfig get` to a `mktemp` file, `kubectl config --kubeconfig f rename-context k3d-hsl hsl-nonprod`, then merge with `KUBECONFIG=~/.kube/config:f kubectl config view --flatten`. About -25. Risk: rewrites the user's kubeconfig; back it up, and re-check that Skaffold still pushes rather than imports. Verify the current server-URL guard stays. |
| `lifecycle/upkeep.fish` | 116 | `nonprod:run-upkeep` (no other caller) | **User decision: DELETE** (-124 with task and docs), since the daily CronJob covers normal operation and nothing but docs uses the rerun. If kept, NATIVE partly: let the processor read the date from an env var (it already validates `date.fromisoformat`, `upkeep.py:25`; add "before today" there), then `kubectl create job --from=cronjob/history-upkeep --dry-run=client -o yaml \| kubectl set env --local -f - ...`; TTL into the CronJob. About -45, plus a few lines of tested Python. `kubectl wait` cannot wait for Complete **or** Failed (multiple `--for` are ANDed, kubectl 1.36 help), so the poll stays. |
| `lifecycle/feed_flag.fish`: read | 15 | `run`, `deploy` | KEEP. |
| `feed_flag.fish`: seed once | 15 | `deploy` | Possible NATIVE: an initContainer copying a seed `features.yaml` into Flipt's local backend when absent, deleting `live-feed-flag.json` too. **Not verified** (file layout and first-start behaviour of the v2 local backend). Keep unless spiked. |
| `lifecycle/history_store.fish` | 16 | `deploy`, `bootstrap` | KEEP. Already `openssl` + `kubectl create secret`. A secrets operator is far more than 16 lines. |
| `lifecycle/prod_bootstrap.fish`: orchestration | ~70 | `prod:bootstrap` | KEEP. |
| `prod_bootstrap.fish`: `install_flux` CRD-first apply | 50 | same | Simplify: apply the stage, `kubectl wait --for=condition=Established crd --all`, apply again. About -25. `flux install` would replace the digest-pinned export: not recommended. **Prod only** (an empty-cluster case can be tried on a scratch k3d). |
| `lifecycle/front_proxy.fish` | 205 | `deploy` (network join), `bootstrap` | See below. |

`front_proxy.fish` by job:

| Job | Lines | Verdict |
| --- | --- | --- |
| `run_front_proxy` (run args, spec hash label, recreate decision) | 45 | NATIVE: a `compose.yaml` in `deploy/server/front-proxy/` with `DOCKER_HOST=ssh://netcup-hsl docker compose up -d`. Compose recreates on config change itself; `gw_priority`, `ipv4_address`, external networks are in the [Compose reference](https://docs.docker.com/reference/compose-file/services/). |
| `ensure_front_network` (41) | 41 | Partly. The networks exist and hold k3d nodes, so declare them `external:` and keep a short create/connect (about 15). |
| `install_front_proxy_routes` | 7 | KEEP (a remote bind mount needs the file on the server; inline `configs.content` would put the routes inside the compose file). |
| `check_front_isolation` + `validate_front_names` | 23 | KEEP. A security check of what shares a network with the proxy. |
| `wait_for_front_proxy`, way-back message | 23 | `docker compose up --wait` needs a healthcheck and does not prove the public TLS path: KEEP the curl loop. |

Estimate 205 to about 90 (+35 YAML). **Highest risk of all**: the one public listener of prod and nonprod;
the switch from a `docker run` container to a Compose one means one recreate (both URLs blink), and a mistake
is visible only on prod.

### cluster/inspect/readings.fish (160)

| Job | Lines | Callers | Verdict |
| --- | --- | --- | --- |
| `status` with diff against the last reading | 89 | `nonprod:status`; `PERFORMANCE.md` | DELETE the diff; `kubectl get pods -A -o custom-columns=...` (name, UID, restarts, phase) in a 3-line function. **User decision**: loses "replaced since last time". |
| `metric` | 19 | `nonprod:metric`; `PERFORMANCE.md`, `TESTING.md` | KEEP shortened to ~8 (the `get --raw` call and one `yq`). `promtool query instant` (pinned) needs a URL, so a `kubectl proxy` or forward: more code, not less. |
| `stream` | 16 | `nonprod:stream`; same docs | Shorten to `curl -sN --max-time N $url \| cut -c1-300` (~4). Loses the event count and non-zero exit. |

### cluster/deploy/publish.fish (178), `gate.yml` job `publish` only

| Job | Verdict |
| --- | --- |
| env and signed-release checks (~20) | KEEP the signed-release refusal. The long env test can be a loop. |
| input-digest tags, reuse or build + scan + push (~55) | KEEP. `docker/build-push-action` or Skaffold's local cache do not give "same inputs, same tag, reuse from ghcr" on a fresh runner (Skaffold artifact cache behaviour in CI not verified), and losing it restarts pods on every release. |
| copy `deploy/`, `kustomize edit set image`, build per stage (~20) | Possible NATIVE: `skaffold render -a builds.json` ([CLI](https://skaffold.dev/docs/references/cli/)), but it renders one `manifests` set; five stages would need five configs. No saving. KEEP. |
| render refusals: Secrets, `dev` tags, digests, `Never` (~35) | KEEP (public artifact). Could move next to the gate's manifest checks: moves lines, removes none. |
| push, cosign sign, verify, tag (~25) | KEEP. Already `flux` and `cosign`. |

About -25 at most by tidying. **Release-only**: it cannot run locally. It sources
`scripts/checks/trivy_policy.fish` (the other audit's file).

### feed/

| File | Lines | Called by | Verdict |
| --- | --- | --- | --- |
| `feed_scenario.py` | 250 | publisher, tests, `contracts/scenario.schema.json` | KEEP. Domain logic of the emulator, tested; no tool renders relative event times. |
| `publish_scenario.py` | 144 | `feed:publish`, `tests/browser/drivers/feed/publish-scenario.ts` | KEEP. `--schema` and `--dry-run` (~15) are for hand use; `mosquitto_pub` would need the rendering anyway. |
| `message_kind.py`, `mode.py`, `raw_direction.py`, `stop_event.py` | 38 | `feed_scenario.py` | KEEP. `mode` and `raw_direction` repeat the ingest's domain enums, on purpose an independent producer. Merging the four into one file saves almost nothing. |
| `sample_hfp.py` | 101 | `feed:sample`; `PERFORMANCE.md` PQ-12 | NATIVE: `mosquitto_sub -h mqtt.hsl.fi -t '...' -C N -W S -F %J` from the repo's mosquitto image ([man page](https://mosquitto.org/man/mosquitto_sub-1.html); `-C`, `-W`, `-F` confirmed in the changelog, image not run). -101 (+3 task lines). Loses per-type limit and `--fields` (`jq`/`duckdb`). |
| `measure_stage_age.py` | 79 | `feed:measure-stage-age` | DELETE. A PQ-12 diagnostic. The pod side is `stage_age_seconds{stage="ingest_receipt"}` in Prometheus; the outside-the-pod comparison is what would be lost. |
| `measure_ingest_threads.py` | 206 | `feed:measure-ingest-threads` | DELETE (finding 2). Cgroup CPU and throttling are Prometheus queries already in `PERFORMANCE.md`; main-thread state, socket queue and PSI have no replacement there. |
| `scenarios/burst-with-duplicates.json` | 69 (data) | nobody | DELETE. |
| `tests/test_feed_scenario.py` | 245 | `gate.fish` `pytest-feed` | KEEP. |

**User decision for both measure scripts**: PQ-12 in `PERFORMANCE.md` still says "to confirm at a busy hour,
run" them, and the todo of 2026-11-30 (ingest lag metric) mentions them. Deleting means closing or rewording
PQ-12. The `stage_age_seconds` metric appears to cover much of that todo.

### generate/, dev/, server/

| File | Lines | Called by | Verdict |
| --- | --- | --- | --- |
| `generate_python_models.py`: render | ~25 of 95 | `schema:generate-python-models`, `check_schema_regen.fish` | KEEP. The library has no CLI without the extra `dc-avro` package (file's own note, 2026-12-09; not re-checked). |
| same: faithfulness check of models against `.avsc` | ~30 | same | KEEP. Silent failure otherwise. It could become a pytest in the ingest, which moves lines only. |
| `dev/log_command.fish` | 41 | `dev:log-command` only; no gate, CI or script | **User decision: DELETE** (a session convenience; `cmd >build/x.log 2>&1` does the core). |
| `server/bootstrap.sh`: Docker apt pins, daemon.json, inotify, k3d | 100 | `server:bootstrap` | KEEP. Ansible would be a new tool and about as many YAML lines; netcup cloud-init not verified. Run once per server, not provable without a fresh one. |
| `server/harden.sh`: SSH, nftables with rollback, updates, swap | 81 | `server:harden` | KEEP. Same reason; the self-reverting firewall is worth its lines. |

## Ranked by lines removed against risk

**A. Provable locally, nothing live touched**

| # | Change | Lines | Risk |
| --- | --- | --- | --- |
| 1 | Delete the two measure scripts (+2 tasks) | -285 | none to the system; loses diagnostics (decision) |
| 2 | Replace `sample_hfp.py` with `mosquitto_sub` | -101 | very low (public feed) |
| 3 | Delete `log_command.fish` | -41 | none (decision) |
| 4 | Delete the unused scenario JSON | -69 data | none |

**B. Provable on nonprod (read-only or easily redone)**

| # | Change | Lines | Risk |
| --- | --- | --- | --- |
| 5 | Cut `readings.fish` | -135 | low, read-only commands |
| 6 | Tunnel and flag forward to `ssh -F` + `systemd-run` | -65 | low |
| 7 | `ensure_tools`/`require_tools`, stage banners, duplicate probe, pipestatus helper, one lock re-exec | -90 | low; needs one full deploy |
| 8 | Schema registration by the existing Job | -53 | medium (ordering, immutable Job) |
| 9 | `run-upkeep`: env var (-45) or delete (-124) | -45 | low |
| 10 | kubeconfig by `kubectl config` | -25 | medium (user's kubeconfig) |
| 11 | Bucket hook into the shared stack | -15 | low to medium (also prod's manifest, render must not change) |

**C. Only provable on prod, a release or a fresh server (do last, one at a time)**

| # | Change | Lines | Risk |
| --- | --- | --- | --- |
| 12 | Front proxy to Compose | -115 (+35 YAML) | **high**: both public URLs |
| 13 | `install_flux` apply-twice | -25 | medium: only a fresh or broken cluster exercises it |
| 14 | `publish.fish` tidy | -25 | high for the gain: **skip** |
| 15 | `server/*.sh` | 0 | keep |

A: -427. B: about -430. C without row 14: about -140.

## Proposed target layout

```text
scripts/
  cluster/
    cluster.fish, prod.fish, command_line.fish          ~135
    deploy/     build_images, stages, waits, publish    ~250   (registry_subjects gone)
    lifecycle/  deploy run health state tunnel upkeep
                feed_flag history_store k3d_cluster
                front_proxy prod_bootstrap              ~880
    inspect/    readings.fish                            ~25
  feed/         feed_scenario, publish_scenario, 4 enums, tests    ~432 (+245 tests)
  generate/     generate_python_models.py                 95
  server/       harden.sh, bootstrap.sh                  181
  (dev/ removed; update scripts/router.md)
```

Expected non-test total about **2,000** (from 2,977), with `run-upkeep` kept.

## Constraints for whoever carries it out

- Each deletion takes its `mise.toml` task and doc lines in the same change (Constitution Sections 5 and
  "How to Maintain"; `PERFORMANCE.md`, `TESTING.md`, `NONPROD.md`, routers, `docs/rushmore/entity-router.md`).
- `gate.fish` calls `build_images.fish`, `cluster.fish deploy|run` and `pytest scripts/feed/tests`.
- The transient timers `live-feed-on/off` (2026-12-21) on netcup-hsl were not inspected. Do not change Flipt,
  its Service or the tunnel's server side before reading what they call, and do not reboot the server.

## Not verified

- No replacement was prototyped or run. Line savings are estimates.
- Checked against docs or local help: Skaffold status check and render, Compose networks/configs,
  `mosquitto_sub` options (changelog), `kubectl wait --for`, `systemd-run --user` flags.
- Not checked: Docker's page on `DOCKER_HOST=ssh://` with Compose, Flipt v2 seeding, `skaffold --force` on a
  Job, `ssh -F` behaviour with this user's ssh config, k3d swap-cap options, `mise --timings`, server state.
