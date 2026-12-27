<!-- markdownlint-disable MD013 -->

# The nonprod cluster

The rules are in [CONSTITUTION.md](CONSTITUTION.md) Section 6. This file describes the cluster they apply to.

## What it is

- The cluster `hsl` is a k3d cluster on the rented server netcup-hsl (the SSH alias), always on. It starts in test mode, and the flag `live-feed` switches the ingest to HSL's broker while it runs.
- One server node capped at 8 GiB of memory and swap, the Traefik bundled with k3s and metrics-server disabled, and a registry container `hsl-registry` beside it (`deploy/server/k3d/cluster.yaml`, `ADR-tech-0012` as amended 2026-12-09 and 2026-12-14).
- Three published ports are on the server's loopback (console-server on 18473, the Kubernetes API on 6550, the registry on 5111) and are reached from the developer's machine through one SSH tunnel, on the same port numbers there as here.
- The cluster publishes nothing on the public address. The front proxy `hsl-front-proxy` holds the server's ports 80 and 443, past its firewall, and reaches this cluster's Traefik over `hsl-front-nonprod`, a Docker network it shares with this cluster's node only ([SECURITY.md](SECURITY.md#published-ports)).
- The server was set up once by `scripts/server/harden.sh` and then `scripts/server/bootstrap.sh` (Constitution Section 4). The first deploy creates the cluster.
- The PVCs `data-prometheus-0`, `fluent-bit-logs`, `flipt-flags`, `traefik-acme`, `seaweedfs-data` and `refinement-processor-archive` are local-path volumes on the server: they survive a pod deletion and a restart of the node but not `k3d cluster delete`. How to read what the first two hold is in [PERFORMANCE.md](PERFORMANCE.md), "Reading the live readings".

## The feed flag

- Flipt in `hsl-platform` holds the boolean flag `live-feed`, off by default. While it is on the ingest reads HSL's broker, while it is off the test broker. A deploy keeps the flag where it was left and checks the ingest's newest `broker_selected` line against it.
- `mise run nonprod:run` refuses while the flag is on or cannot be read, so a test never runs against live data. A deploy runs either way and its broker stage then expects HSL's broker.
- `mise run nonprod:live-feed on <minutes>` (1 to 1500) arms a switch-off on the server, prints its time and only then turns the flag on; a second `on` replaces it, counted from now. `mise run nonprod:live-feed off` ends it at once. `on` takes the cluster lock and `off` does not, so do not run `off` while an `on` is still working: it can remove the switch-off and leave the flag on.
- The switch-off is the systemd unit `hsl-live-feed-off` on netcup-hsl (`ssh netcup-hsl systemctl list-timers hsl-live-feed-off.timer`). It needs nothing running on your machine, and tries again every 30 s until the flag service answers.
- Flipt's page is private. `mise run nonprod:open` forwards it to `127.0.0.1:18080` (`flag_service_port` in `project.toml`) beside the console's tunnel, and `mise run nonprod:close` ends both. A flag flipped there arms no switch-off, and an armed one turns the flag off whoever turned it on.
- Every archived row carries `feed_source` (live or test), taken from the broker that delivered it.

## The public URL

- `https://nonprod.hsl-rudvlad473.duckdns.org/` reaches the front proxy `hsl-front-proxy` on netcup-hsl, which passes HTTPS through, untouched, to nonprod's Traefik in namespace `hsl-front` with the visitor's address (PROXY protocol v2), so the limits count each visitor, and routes plain HTTP by host name (`deploy/server/front-proxy/routes.yaml`). Traefik reaches `console-server`, with a Let's Encrypt certificate kept on the claim `traefik-acme`.
- Prod shares the front proxy: the bare name `hsl-rudvlad473.duckdns.org` leads to prod's node. `mise run prod:bootstrap` creates or repairs the proxy and its networks. A nonprod deploy leaves the proxy alone, and connects its node to `hsl-front-nonprod` when the node is not on it.
- Each of the three routes allows a visitor 10 requests a second with a burst of 40. The stream route also allows 4 streams a visitor and 50 in all, and the past-moment route 1 request in flight a visitor, for at most 60 s (`deploy/stacks/front/middleware.yaml`, the same in prod). There is no password and no cookie.

## The console's page

The page is static files, apart from the server: the browser loads it from one address and calls console-server's API at another, which answers only the origins it lists (`platform.page`, set in `deploy/overlays/nonprod/3-services`). console-server holds and serves no file of the page: its `/` answers 302 to the page, the query kept, so `https://nonprod.hsl-rudvlad473.duckdns.org/` and, through the tunnel, `http://127.0.0.1:18473/` lead there ([ADR-tech-0030](../adr/tech/0030-console-page-on-vercel.md)).

### On Vercel

- Visitors see nonprod's page at `https://nonprod-hsl-rudvlad473.vercel.app/`. It calls `https://nonprod.hsl-rudvlad473.duckdns.org`.
- The Vercel project `hsl-console-nonprod` (team `rudvlad473s-projects`, plan Hobby) builds the branch `console-nonprod` and no other. What the repository holds of it is `services/console-client/vercel.json`: the build, the headers, the security policy among them, and the branches that are built.
- These settings are only in Vercel. The first two lines were read back on 2026-12-26 and the last was neither sent nor read; the others were sent and accepted, and the Vercel MCP does not show them:
  - framework Vite, Node 24.x;
  - no deployment protection (SSO, password and trusted IPs off);
  - root directory `services/console-client`, with the files outside it included;
  - toolbar feedback off, system environment variables exposed;
  - `enableAffectedProjectsDeployments` off. Vercel would otherwise skip a push that changes nothing under the root directory, and the page is also built from `project.toml` and the lockfile above it;
  - the variables, for production and preview alike: `CONSOLE_API_ORIGIN=https://nonprod.hsl-rudvlad473.duckdns.org`, `CONSOLE_BRANCH=console-nonprod`, `ENABLE_EXPERIMENTAL_COREPACK=1`;
  - Git Fork Protection, which covers builds of a pull request from a fork: not read, since the Vercel MCP does not show it.
- The domain is assigned to the branch `console-nonprod` and must stay assigned: on Hobby a Preview deployment is deleted after 30 days, except the newest Ready one of a branch that has a domain.
- `mise run nonprod:deploy-page` puts the last commit's page there: it pushes the last commit's files to `console-nonprod` in a commit of their own, which publishes the commits, and waits until the address serves that commit. It refuses while the page has an uncommitted change, or while the commits `origin/main` lacks hold a secret. It deploys no server, so a change of both needs `mise run nonprod:deploy` too. Each push also starts `gate` on GitHub.
- Never push a commit of `main` itself to `console-nonprod`. Prod's project skips it there and then builds nothing when the release moves `console-prod` to it ([why](PROD.md#the-page-on-vercel)).
- The commit that is live is in the page's `meta` tag `commit`: `curl -fsS https://nonprod-hsl-rudvlad473.vercel.app/ | grep 'name="commit"'`. It is the pushed commit; the commit whose files it holds is its first parent, `git log -1 --format=%p origin/console-nonprod` after a fetch.

### From the working tree

`pnpm --dir services/console-client run preview` builds the page and serves it at `http://127.0.0.1:18474` (`page_port` in `project.toml`) with `vercel.json`'s headers. It calls the server through the tunnel (`mise run nonprod:open`), whose address is added to the security policy and is the one difference from the deployed one. Nonprod's server allows this origin and prod's does not. The browser tests and the probes start it themselves.

## The history

- `refinement-processor` writes the Iceberg tables `lake.history.positions` and `lake.history.stop_events` into the SeaweedFS bucket `history` (the claim `seaweedfs-data`; its S3 and catalog ports are open to the processor's, the upkeep's and the history reader's pods only). Its archive checkpoints are on the claim `refinement-processor-archive`.
- The CronJob `history-upkeep` runs at 02:30 UTC. It deletes days older than `[history] days` of `project.toml`, compacts the day, rewrites manifests, expires snapshots and removes orphan files. A run still going after three hours is ended, so a hung run does not stop the later ones.
- The compaction sorts the day by Ingest time, and the upkeep sets the Parquet row-group size of both tables to 4 MiB. A day compacted before the sort came stays unsorted until it is deleted, seven days at most: a rerun does not sort it.
- `mise run nonprod:run-upkeep <YYYY-MM-DD>` runs it again for a past day under the cluster lock and prints its log.
- `mise run nonprod:store -- duckdb -init scripts/cluster/inspect/history.sql` opens DuckDB with the tables attached as `lake`; add `-c '<query>'` for one answer. Any other program runs the same way (`mise run nonprod:store -- aws s3 ls s3://history/`): it gets the store's addresses and admin keys in its environment (`scripts/cluster/lifecycle/store.fish`). The DuckDB session cannot write, but other programs can write and delete. The forward stalls under Spark, and a stalled one does not recover.

### The history reader

`history-reader` answers past moments and the recording's gaps from those tables ([ADR-tech-0023](../adr/tech/0023-history-read-path.md)). Only `console-server` may call it, so ask a moment from its pod or from inside the reader's own. These commands need the tunnel (`mise run nonprod:open`):

```bash
# Its log: history_scanned and history_reader_started at its start, one line per moment read or refused, history_refresh_failed
kubectl --context hsl-nonprod -n hsl-platform logs deployment/history-reader

# Readiness: it is Ready only after its first scan of the history
kubectl --context hsl-nonprod -n hsl-platform get pods -l app.kubernetes.io/name=history-reader

# The newest moment the reader answers, asked inside the cluster; on a quiet test feed "two minutes ago" may be after it
kubectl --context hsl-nonprod -n hsl-platform exec deployment/history-reader -- python -c 'import json, urllib.request as r; from datetime import datetime; api = "http://127.0.0.1:8000/api/v1/"; until = json.load(r.urlopen(api + "recordingHistory", timeout=30))["recorded_until"]; print(until, r.urlopen(api + f"snapshots:lookup?at={int(datetime.fromisoformat(until).timestamp() * 1000)}", timeout=30).read()[:600])'
```

A 503 means that the moment is less than 60 s before the newest recorded report or after it, or that another request holds the reader's one place; a 404 means it is older than the kept days.

## Using it

- The two local ports are `console_port` and `test_broker_port` of the `[nonprod]` table in `project.toml`, read by the fish scripts with `yq -p toml` and by the Python scripts with `tomllib`.
- `mise run nonprod:run -- <command>` runs a command against a healthy cluster with the test broker at `127.0.0.1:18883`.
- `mise run nonprod:open` opens the tunnel, leaves it open and prints console-server's address, `http://127.0.0.1:18473`, until `mise run nonprod:close`. That address is the API. A browser that opens it is led to nonprod's page on Vercel, which is the last commit put there and not the working tree's; the working tree's page is the preview ([the console's page](#the-consoles-page)).
- The broker is fed from a scenario (Constitution Section 1), through the forward `cluster.fish run` opens.

## Known limits

None of these is fixed.

- `nonprod/2-platform` keeps Kafka's data on an `emptyDir` (a development patch the base does not carry), so a Kafka pod deletion or a reboot of the server empties every topic and `_schemas` with it; a deploy registers the subjects again.
- A Schema Registry that keeps reading the missing topic may time out the subjects stage until `deploy/schema-registry` is restarted by hand (seen on the local cluster, not on nonprod).
- After a server reboot the cluster did not recover by itself: Kafka came back with its topics empty and one `cluster.fish deploy` plus a wait made it healthy. At the reboot of 2026-12-18 that first deploy failed on pods in back-off and a second one, run once the ingest was up again, passed.
- A server reboot drops an armed switch-off of `live-feed` and leaves the flag on: run `mise run nonprod:live-feed off` after one.
- Prod, unlike nonprod, came back by itself after the reboot of 2026-12-18, with its Kafka data and history (`.planning/phases/05.3-prod-environment/05.3-MEASUREMENTS.md`, "Reboot").
- A Kafka wipe (the cases above) loses what the archive had not yet written. The processor logs it as `topic_recreated` when the topic's id changes and as `offsets_lost` for the offsets skipped (D-12).
- A `k3d cluster delete` drops the certificate with the claim `traefik-acme`, and Let's Encrypt allows 5 identical certificates a week.
- One front proxy carries both environments: while it is down or being made again, neither public URL answers.
- Nothing recovers nonprod without a deploy. The todos that recorded it (2026-12-01, 2026-12-03, 2026-12-07) are closed with prod's readings.

## Prod beside it

The cluster `hsl-prod` runs prod on the same server ([PROD.md](PROD.md)). Nonprod is where Kubernetes, operator and Traefik changes are tried before a push to `main` takes them to prod. Measurements that need live vehicles can read prod, which is always live, or run here with the flag on and outside `nonprod:run` ([where](PERFORMANCE.md#where-the-live-measurements-can-run)).
