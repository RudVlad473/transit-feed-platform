<!-- markdownlint-disable MD013 -->

# The prod cluster

The rules are in [CONSTITUTION.md](CONSTITUTION.md) Section 6. This file describes the cluster they apply to. Why it is built so: [ADR-tech-0021](../adr/tech/0021-front-proxy-traefik-passthrough.md) (the front proxy) and [ADR-tech-0022](../adr/tech/0022-gitops-flux-oci-releases.md) (the delivery).

## What it is

- The cluster `hsl-prod` is a second k3d cluster on the server netcup-hsl, beside nonprod's `hsl` ([NONPROD.md](NONPROD.md)). Both share the server's memory, CPU and reboots.
- One server node, capped at 8448 MiB of memory and swap (`deploy/server/k3d/cluster-prod.yaml`): its highest working set on the live feed, 7.366 GiB on 2026-12-19, over 0.9. The one weekday peak read, 2026-12-21 in a school holiday, was 6,031 MiB. With nonprod's 8 GiB the two caps are more than the server's 15.6 GiB, and with both nodes live their highest readings plus the host's own use are 92.9% of it ([05.3-MEASUREMENTS.md](../../.planning/phases/05.3-prod-environment/05.3-MEASUREMENTS.md), Memory cap).
- It reads HSL's live feed only: no test broker and no flag service. Otherwise it runs what nonprod runs, with 7 days of history, its upkeep job, metrics and logs.
- It publishes one thing: its Kubernetes API, on the server's loopback port 6551. It has no registry; its nodes pull from ghcr.io.
- Its node is on the k3d network `k3d-hsl-prod` and, with the front proxy, on `hsl-front-prod`.

## The public URL

- `https://hsl-rudvlad473.duckdns.org/` reaches the front proxy `hsl-front-proxy`, which passes HTTPS through to prod's Traefik with the visitor's address. Plain HTTP is redirected.
- Traefik and its limits are the same as nonprod's (`deploy/stacks/front/`): there is no password and no cookie. Its Let's Encrypt certificate is on the claim `traefik-acme` in prod.
- Only `console-server` is public. Prometheus and the stores are reached through the cluster's API.
- The console's page is not on this server: it is `https://hsl-rudvlad473.vercel.app/`, on Vercel, and calls the address above ([The page on Vercel](#the-page-on-vercel)). The address above is the API; its `/` answers 302 to the page, the query kept.

## How a change reaches it

1. A push to `main`.
2. The workflow `gate`: the jobs of `gate`, run side by side, then, once all of them have passed, the job `publish`, which builds only the images whose inputs changed, renders the stages, signs the release and pushes it to ghcr.io as `manifests:0.<run number>.0`.
3. Flux in `hsl-prod` looks every minute, verifies the signature of the newest version and applies the stages in order: `operators`, `platform`, `jobs` (the schema registration), `services`, `front`. `release` keeps Flux's own install.
4. After `publish`, the job `page` moves the page on Vercel to the same commit ([The page on Vercel](#the-page-on-vercel)).

Every push to `main` that passes is a release, documentation-only ones included. Nothing deploys the working tree to prod. A change to `deploy/base/` or `deploy/components/` changes both environments: try it on nonprod before pushing it.

A release pushes to four packages on ghcr.io, public, under `ghcr.io/rudvlad473/transit-feed-platform/`: `console-server`, `hfp-feed-ingest`, `refinement-processor` and `manifests`. A fifth public package, `console-client`, holds the old images of the page: nothing is pushed to it, and it is kept because the releases up to the last one that held the page name its images ([ADR-tech-0030](../adr/tech/0030-console-page-on-vercel.md)).

## The page on Vercel

### The project

The Vercel project `hsl-console-prod` (team `rudvlad473s-projects`, plan Hobby) builds the branch `console-prod` and no other. What the repository holds of it is `services/console-client/vercel.json`, which nonprod's project reads too ([NONPROD.md](NONPROD.md)). These settings are only in Vercel:

- Read back on 2026-12-27: framework Vite, Node 24.x, no deployment protection (SSO, password and trusted IPs off); the variables, for production and preview alike, `CONSOLE_API_ORIGIN=https://hsl-rudvlad473.duckdns.org`, `CONSOLE_BRANCH=console-prod`, `ENABLE_EXPERIMENTAL_COREPACK=1`; the domain `hsl-rudvlad473.vercel.app`, assigned to the branch `console-prod`.
- Sent and accepted, and not shown by the Vercel MCP: root directory `services/console-client` with the files outside it included, toolbar feedback off, system environment variables exposed, `enableAffectedProjectsDeployments` off. The last one's effect was seen on 2026-12-27: a push that changed nothing under the root directory was built.
- Not read on 2026-12-27, since the Vercel MCP does not show it: Git Fork Protection, which covers builds of a pull request from a fork. The repository is public.

The domain must stay assigned to the branch: on Hobby a Preview deployment is deleted after 30 days, except the newest Ready one of a branch that has a domain.

### How it follows a release

The job `page` of `gate.yml` runs after `publish`. It moves `console-prod` to the released commit, forward only, and waits up to 75 s until the page names that commit. It is green then.

It is green too, with a notice, when `console-prod` is already past the released commit: the gate of an older push ended after a newer release, or was rerun. Flux ignores that run's lower version and the page stays on the newer release, so there is nothing to repair.

Vercel and Flux do not wait for each other, so for some minutes the page can be ahead of its server or behind it. At the first such release (2026-12-27) the page was live 180 s before Flux reported `services` Ready. **A change of the API therefore has to work with the page of the release before it and of the release after it.**

Which commit is live is in the page's `meta` tag `commit`:

```bash
curl -fsS https://hsl-rudvlad473.vercel.app/ | grep 'name="commit"'
```

Do not push a commit of `main` to any branch Vercel watches before it is released. Vercel built nothing for a commit that prod's project had already skipped on `console-nonprod` (2026-12-27; its documentation says it can reuse a deployment for the same commit), so a release of it would leave the page behind. `mise run nonprod:deploy-page` pushes a commit of its own for this reason.

### When the job `page` is red

The release is out by then: only the page is behind. The job's log says which of two cases it is.

1. **The branch was not moved** (the first step failed), and it is not past the released commit either. If a call to GitHub failed, rerun the job, or push the branch by hand. A push of a commit Vercel had not built went live in 36 s (2026-12-27):

   ```bash
   git push origin <commit>:refs/heads/console-prod
   ```

   **Never force this push**: it can put an older page in front of a newer server. If git refuses it, `console-prod` holds a commit that the released one lacks. Find where it came from before changing anything: `git fetch origin && git log <commit>..origin/console-prod`.

2. **The branch is on the commit and the page does not name it** (the second step failed). The same push now does nothing. Look at the project's deployments first: a failed build is fixed in the code. Otherwise create a deployment of the commit. In Vercel's dashboard: the project `hsl-console-prod`, Deployments, Create Deployment, the commit's SHA, and `console-prod` if it asks for the branch. **The dashboard steps are from [Vercel's documentation](https://vercel.com/docs/git#creating-a-deployment-from-a-git-reference) and were not tried.** The same thing through the Vercel MCP (`create_deployment` with that commit, ref `console-prod` and `forceNew`) moved the page in 45 s on 2026-12-27.

Moving `console-prod` back to the release before and forward again with git does **not** repair it. Tried on 2026-12-27 on commits Vercel had already built: neither move created a deployment.

**A 403 is not this.** An answer with the header `x-vercel-mitigated: challenge` means Vercel's firewall is challenging that one client. On 2026-12-27 it did so to the developer's machine after some dozens of requests in a few minutes, and to the server, asking every 5 s, after 32 requests, twice; each time for about 10 minutes. A browser driven by Playwright did not pass the challenge. Ask from somewhere else before treating the page as down, and leave a minute between requests when watching it. The job `page` asks at most 26 times.

### Rolling it back

The `git revert` that rolls the release back ([Rolling back](#rolling-back)) moves the page too: the revert is a new commit, released and built like any other. The command above then names the revert.

## Looking at it

`mise run prod:status` prints the release Flux pulled, whether each stage is Ready and on which revision, then every pod with its readiness, restarts and UID. `mise run prod:metric '<query>' [time]` asks prod's Prometheus one instant query and prints one line per series. The time is RFC 3339 (with `Z` or an offset) or Unix seconds, and without one the query reads now; Prometheus keeps 7 days at most, so an older time matches nothing. Both tasks open the SSH tunnel and leave it open, take no cluster lock and write nothing to prod. Queries to start from: [Reading the live readings](PERFORMANCE.md#reading-the-live-readings).

```bash
mise run prod:status

# The processor's largest working set in the two hours before 06:00 UTC yesterday
mise run prod:metric 'max by (pod) (max_over_time(container_memory_working_set_bytes{namespace="hsl-platform",container="refinement-processor"}[2h]))' "$(date -u -d 'yesterday 06:00' +%FT%TZ)"
```

`mise run prod:store -- <command>` runs a program with the history store's addresses and admin keys in its environment (`scripts/cluster/lifecycle/store.fish`). Prefer `nonprod:store` when nonprod's data answers the question. Prod's store has a 768 MiB limit and was OOM killed twice (2026-12-19, 2026-12-20), so read a bounded time and few columns, and leave DuckDB's two threads as they are: on 2026-12-22, at two threads, copying the needed columns of one whole day, 82,974,025 positions, took 11 minutes and the store held at most 665,550,848 bytes of anonymous memory ([C-046](../spikes/C-046-history-read-path.md#the-live-day-rules-8-9-and-13)). Do not write: this history has no backup.

```bash
# Positions by mode in one hour of yesterday, from 06:00 UTC. appended_time is the partition column, so a bound on it keeps the read to that day
mise run prod:store -- duckdb -init scripts/cluster/inspect/history.sql -c "SELECT mode, count(*) FROM lake.history.positions WHERE appended_time >= date_trunc('day', now()) - INTERVAL 18 HOUR AND appended_time < date_trunc('day', now()) - INTERVAL 17 HOUR GROUP BY mode"
```

The `kubectl` commands below need the tunnel: `mise run nonprod:open` opens the one SSH tunnel, which carries prod's API too, and writes nothing to prod; `mise run nonprod:close` ends it. The context `hsl-prod` is written on this machine by `mise run prod:bootstrap`.

```bash
# The page-load browser cases against prod's page and its server
CONSOLE_BASE_URL=https://hsl-rudvlad473.vercel.app CONSOLE_API_ORIGIN=https://hsl-rudvlad473.duckdns.org pnpm --dir tests/browser exec playwright test --project=page-load --grep-invert 'banner up'
```

The history reader, `history-reader`, which answers past moments for `console-server` ([ADR-tech-0023](../adr/tech/0023-history-read-path.md)). It is in prod from the first release that holds it (see [Its data](#its-data) for what that release needs). All three commands only read the history:

```bash
# Its log: history_scanned and history_reader_started at its start, one line per moment read or refused, history_refresh_failed
kubectl --context hsl-prod -n hsl-platform logs deployment/history-reader

# Readiness and restarts: it is Ready only after its first scan of the history
kubectl --context hsl-prod -n hsl-platform get pods -l app.kubernetes.io/name=history-reader

# A moment, asked inside the cluster (at is epoch milliseconds; this one is an hour ago). It costs the node the memory of one moment's read
kubectl --context hsl-prod -n hsl-platform exec deployment/history-reader -- python -c 'import time, urllib.request; print(urllib.request.urlopen(f"http://127.0.0.1:8000/api/v1/snapshots:lookup?at={int((time.time() - 3600) * 1000)}", timeout=30).read()[:600])'
```

**The first release with the reader** puts 896 MiB more on prod's node, and the node lacks that headroom: rule 6 of [C-046](../spikes/C-046-history-read-path.md#after-the-build) is not met. After such a release, watch `mise run prod:status` until every stage is Ready, look for `Evicted` or OOM-killed pods, and read the node's working set (`mise run prod:metric 'container_memory_working_set_bytes{id="/"}'`). If prod is worse than before, [roll back](#rolling-back).

The history upkeep, for its first night after a release that changes it and for any later doubt. It runs at 02:30 UTC, and all four commands only read:

```bash
# Its jobs are named history-upkeep-<number>: is the last one Complete?
kubectl --context hsl-prod -n hsl-platform get jobs

# Its pods. A pod that outgrew a volume has the reason Evicted and the volume's name in its message
kubectl --context hsl-prod -n hsl-platform get pods -l app.kubernetes.io/name=history-upkeep \
  -o custom-columns=NAME:.metadata.name,PHASE:.status.phase,REASON:.status.reason,MESSAGE:.status.message

# Its steps: compact_day must appear for lake.history.positions and for lake.history.stop_events
kubectl --context hsl-prod -n hsl-platform logs job/history-upkeep-<number> | grep upkeep_step

# While the job runs: the bytes used by its volume tmp, from the node's kubelet
node=$(kubectl --context hsl-prod get nodes -o jsonpath='{.items[0].metadata.name}')
kubectl --context hsl-prod get --raw "/api/v1/nodes/$node/proxy/stats/summary" |
  yq -p json '.pods[] | select(.podRef.name == "history-upkeep-*") | .volume[] | select(.name == "tmp") | .usedBytes'
```

The kubelet refreshes that figure only every minute or two, and the volume ends with the pod. Run the last command several times during the sort and take the largest value as a lower bound: on nonprod the largest was 4,319,862,784 bytes where `du` in the pod read 4,400,652,288 ([C-046](../spikes/C-046-history-read-path.md#the-upkeeps-sort-at-prods-row-count)).

`nonprod:status` and `nonprod:metric` read nonprod, `nonprod:store` reaches nonprod's history, and prod has no `stream` and no `run`. The browser scenario and property projects need the test broker, so they stay on nonprod.

Measurements that need live vehicles can read prod, which is always live, without touching nonprod's flag: the processor's lag and memory are in prod's Prometheus. The other measurements of [PERFORMANCE.md](PERFORMANCE.md#where-the-live-measurements-can-run) have not been tried against prod.

## Rolling back

`git revert` the change and push. It is a new release, so it arrives after one gate run and the rollout: about 25 minutes (23 from the push to every stage Ready on 2026-12-27). **This has not been exercised**: watch the first one with `mise run prod:status` until every stage shows the new revision and is Ready.

- A revert removes no data and no registered schema version, and Flux deletes no claim, Namespace, CRD, Kafka resource or topic.
- Releases up to `0.21.0` are unsigned and refused.
- There is no faster path. If a bad release cannot wait one gate run, that is the trigger to build one (ADR-tech-0022).

## If the signing identity changes

Prod applies only releases signed by `.github/workflows/gate.yml` on `main` of `RudVlad473/transit-feed-platform`. If the workflow or the repository is renamed or moved, prod refuses every new release until the corrected `deploy/overlays/prod/0-flux/ocirepository.yaml` is applied by hand, with the tunnel open:

```bash
kubectl --context hsl-prod apply --server-side --force-conflicts -f deploy/overlays/prod/0-flux/ocirepository.yaml
```

`prod:bootstrap` does not do this, because it applies `0-flux` only while the `Kustomization` `release` is not Ready. A renamed workflow file also restarts its run number, so raise the version in the `publish` job (for example `1.<run number>.0`) above every published one. Neither step has been exercised.

## Its data

| What | Claim | Made by |
| --- | --- | --- |
| Kafka's topics and `_schemas` | `data-0-hsl-dual-0` | Strimzi (`deleteClaim: false`) |
| history tables | `seaweedfs-data` | the release |
| the processor's archive checkpoints | `refinement-processor-archive` | the release |
| metrics | `data-prometheus-0` | the StatefulSet |
| logs | `fluent-bit-logs` | the release |
| the certificate (in `hsl-front`) | `traefik-acme` | the release |

- They are local-path volumes on the server: they survive a pod deletion and a reboot, and are lost with `k3d cluster delete hsl-prod`. There is no backup.
- Dropping one from the manifests deletes nothing: Flux prunes no claim.
- The Secrets `seaweedfs-credentials` and `history-reader-credentials` are made by `prod:bootstrap` and are in no release.
- Before the first release that holds the history reader, run `mise run prod:bootstrap` once: it makes the reader's Secret and leaves the admin's as it is. Not yet run on prod for the reader's Secret (2026-12-24).
- If it was forgotten, the reader's pod does not start, so the `services` stage stays unready and `front` waits for it; the store runs on without the reader's identity. Run `mise run prod:bootstrap`, then delete the `seaweedfs` pod (`kubectl --context hsl-prod -n hsl-platform delete pod -l app.kubernetes.io/name=seaweedfs`), so that the new one reads the Secret. This case is read from the manifests and has not been tried in a cluster.

## A reboot

Prod comes back by itself, with no command. At the reboot of 2026-12-18 (one sample, `.planning/phases/05.3-prod-environment/05.3-MEASUREMENTS.md`):

- The first live event was back 8 min 28 s after the boot. Kafka's old records, the subjects, the history rows already written and the certificate were unchanged.
- About 8 minutes of the live feed are missing from history: the feed is MQTT QoS 0, so a reboot always loses its own duration.
- The ingest and the processor restart several times while the Schema Registry and Kafka are not yet there.
- Docker force-killed both nodes 10 s into their drain. Nothing was lost that time; the todo of 2026-12-18 on the drain holds it.

After a deletion of the Kafka pod, live events were back in 46 s with no command, and no loss showed (one sample, same file).

## A fresh server

`mise run server:harden <ssh host>`, `mise run server:bootstrap <ssh host>`, `mise run nonprod:deploy`, then `mise run prod:bootstrap`, which needs nonprod's node for the front proxy. This order has not been run on an empty server.

## Known limits

None of these is fixed.

- Nothing alerts anybody when prod is unhealthy (C-045 of `docs/stack/DEFERRED.md`). The host-clock alerts of
  [TIME_SYNC.md](TIME_SYNC.md) show on Prometheus only.
- One server and one front proxy carry both environments.
- A history upkeep that fails or is evicted raises no alert (C-045). No later night compacts the day it was for, and a moment of such a day takes longer than 5 s to answer: p95 6,745 ms, read on nonprod on a day of 1,441 small files a table ([C-046](../spikes/C-046-history-read-path.md)).
- The release's version tag is not signed, so whoever can write the package can have an older signed release applied ([SECURITY.md](SECURITY.md#signed-releases)).
- After a reboot the processor's live checkpoint, on an `emptyDir`, is gone, and the live query starts at the newest offset. The archive's checkpoints are on a claim, and at that reboot history had no missing offset.
- Some page-load cases run close to their 30 s limit against the live feed; one exceeded it in each of two full runs and passed alone.
- The third-party images have open HIGH findings with a fix, which the weekly scan reports and the push gate does not run (todo of 2026-12-18). Flux's own images have accepted ones until 2027-01-31.
- Not observed in prod: a failing schema Job holding `services` on the old release, and a release that drops an object.
