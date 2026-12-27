<!-- markdownlint-disable MD013 -->

# Security: conditions, procedures and exceptions

The rules are in [CONSTITUTION.md](CONSTITUTION.md) Section 4. This file holds the conditions, steps and exceptions they point at, and the decisions behind them.

## Transitive npm advisories

A transitive npm package with an advisory that has a fix is pinned past it by an exact-version `overrides` entry in the root `pnpm-workspace.yaml` (the only file pnpm 11 reads settings from), which the console client's Dockerfile copies. OSV-Scanner and `trivy fs` then re-run over the lockfile.

## Adopting a new version

A new version of an artifact already approved is adopted without asking the user when all of these hold (user decision 2026-12-06):

- It is the same artifact: same ecosystem and the same group and name. A changed group or name is a new artifact.
- It is a patch or minor bump, never a major one.
- It comes from the registry the artifact already comes from (Maven Central, PyPI, the npm registry).
- It was released at least 7 days earlier, by the registry's own date (such as Central's `Last-Modified`): the window in which a hijacked release is usually caught and pulled.
- It is pinned by hash, checked against the registry's published checksum.
- It is scanned clean (OSV, and the image or `trivy fs` scan).
- It is recorded, old to new with the reason, in the commit and the plan's SUMMARY.

Anything else (a new artifact, a changed group or name, a major bump, another source, a younger release, a scan finding) still needs the user's approval. Container images stay under the [remote image steps](#adding-a-remote-image).

Adopted before the 7-day age, each on the user's word:

- `login` and `passwd` `1:4.13.1+dfsg1-0+deb12u1` in the two Python images, for CVE-2026-150246 (user decision 2026-12-17).
- `libc6`, `libc-bin` and `locales` `2.35-0ubuntu3.20` in `console-server`, taken on 2026-12-25 under the user's instruction of 2026-12-24 to take the recommended option for open items. It is Ubuntu's security update [USN-9923-1](https://ubuntu.com/security/notices/USN-9923-1) for CVE-2026-146837 and CVE-2026-146838, published to `jammy-security` on 2026-12-23. The archive no longer served the pinned `3.19`, so the image did not build.

## Exceptions to "fix, never accept"

One exception is for the jars of the `refinement-processor` image only (user decision 2026-12-06, phase 3 D-19): a finding with a fix that sits in a shaded or non-swappable jar is accepted, narrowed by `paths` to that jar and with an expiry. Such a library is compiled into `hadoop-client-runtime`, `parquet-jackson`, `spark-core` or `spark-network-common`, so it has no jar of its own to replace. A standalone jar with a patched release is swapped and a jar the job never loads is deleted, never accepted. The image's own jars and every other image stay under the rule.

The Iceberg runtime jar `iceberg-spark-runtime-4.1_2.13-1.12.0.jar` is under this exception too (user decision 2026-12-12, phase 5 D-14): its guava and jackson are shaded inside it, 1.12.0 was the newest release when it was added, and its entries expire on 2027-03-31. The other Iceberg jar, `iceberg-aws-bundle`, is pinned by SHA-256 and has no accepted finding.

Another is the Flipt v2.14.2 image (user decision 2026-12-12, phase 5 D-14): its findings are accepted, narrowed to that image by its digest and with an expiry of 2027-03-31 in `shared/configs/supply-chain/.trivyignore.yaml`. They are in OpenSSL (`libcrypto3`, `libssl3`), BusyBox and `klauspost/compress`, which sits compiled into the `flipt` binary; v2.14.2 is still Flipt's newest release.

Another is the registry image, listed under [images the remote scan does not see](#images-the-remote-scan-does-not-see).

The two Flux controller images (v1.10.3 of `source-controller` and `kustomize-controller`, approved 2026-12-18, phase 05.3 D-15) have findings in OpenSSL, BusyBox, SQLite and `golang.org/x/net` that are fixed upstream and in no release of either controller. They are accepted in `shared/configs/supply-chain/.trivyignore.yaml`, narrowed to the two images and their binaries, until 2027-01-31 (user decision 2026-12-18, phase 05.3 D-18).

The `node-exporter` v1.13.1 image was released before it was approved: it was added without the approval of the [remote image steps](#adding-a-remote-image) and reached `main` with no accepted finding. The user approved it afterwards, on 2026-12-19, and accepted `CVE-2026-97044`, `97047`, `97048`, `97049`, `97050` and `97053`, narrowed to its binary `bin/node_exporter` in `shared/configs/supply-chain/.trivyignore.yaml`, until 2027-01-31. They are in the Go standard library and `golang.org/x/net`, fixed in Go 1.27.5 and `x/net` 0.64.0; 1.13.1 was the newest `node-exporter` release on that day.

## Adding a remote image

A remote image is one this repository does not build. In order:

1. Pin it by digest in the manifest's `image` line.
2. A human approves the artifact before it is installed: a blocking checkpoint in the plan that adds it, never auto-approved. A pre-release or release-candidate tag needs that same approval, named as a pre-release, as any new artifact does.
3. Put the line in a manifest an overlay renders.
4. Run `mise run gate:remote-images`, which scans it by that reference.

Traefik, SeaweedFS, Flipt and the two Flux controllers were added so; the controllers' [findings](#exceptions-to-fix-never-accept) are accepted until their next release. Traefik's custom resource definitions come with it as a vendored YAML file, `deploy/base/traefik-crds/kubernetes-crd-definition-v1.yml`, fetched from the same tag as the image with the SHA-256 of the upstream file in its header; a Traefik bump replaces that file with the one of the new tag, and it is approved with the image.

A finding with a fix is fixed by bumping the pin, which is a new artifact and needs the approval again. A checker pinned in `mise.toml` for that image is bumped with it when a build of that version exists, otherwise the difference is recorded. A finding with no fix goes in `shared/configs/supply-chain/.trivyignore.yaml` under `vulnerabilities` with a statement, `expired_at` and a narrowing by `paths` or `purls` to that image. A bump that would move a version a locked ADR names goes to a new ADR first.

## Images the remote scan does not see

Not seen by the remote image scan, and not covered:

- The images the Strimzi operator launches from its own environment defaults for a component the Kafka resource does not enable. Only the topic operator's image is read, from `STRIMZI_DEFAULT_TOPIC_OPERATOR_IMAGE`; enabling Cruise Control, the Kafka exporter or a user operator adds an image the scan does not see until its variable is read too.
- The k3s node image and the registry image (`registry:3.1.3`, by digest) named in `deploy/server/k3d/cluster.yaml`, which is not a Kustomize overlay. Both are scanned by hand. The registry image's fixable HIGH findings are a second accepted exception, the user's decision in `04.1-01-SUMMARY.md`, with no `shared/configs/supply-chain/.trivyignore.yaml` expiry to bring it back for review.
- The images k3s pulls for itself in `kube-system` (`kubectl --context hsl-nonprod -n kube-system get pods -o jsonpath='{..image}'` lists them).
- The test images, which no overlay renders: those the services' integration tests start.

## Images that keep a package installer

- The Debian-based final stages of `hfp-feed-ingest` and `refinement-processor` keep the base image's `apt` and run it to install security fixes the pinned base does not hold yet (user decision 2026-12-07).
- The Ubuntu-based final stage of `console-server` keeps `apt` too and runs it to install a glibc security fix the pinned base does not hold yet (user decision 2026-12-11). `.planning/todos/pending/2026-12-10-remove-the-image-package-upgrades-once-the-bases-have-them.md` removes that layer.

## Workload exceptions

Why Prometheus and Fluent Bit need their exceptions is written in their manifests (`deploy/base/prometheus/`, `deploy/base/fluent-bit/`).

Traefik is the third workload that mounts a service account token, through an explicit projected volume, because it reads its routes from the Kubernetes API. Its Role is namespaced to `hsl-front`, it has no ClusterRole, and `traefik` cannot list a Secret in `hsl-platform`. Its accepted Trivy findings (`KSV-0036`, `KSV-0113`, `KSV-0108`, `KSV-0125`) are in `shared/configs/supply-chain/.trivyignore.yaml` with their reasons and an expiry.

In `hsl-prod`, Flux's `source-controller` and `kustomize-controller` mount their own token the same way. `kustomize-controller` is bound to `cluster-admin` by the standard install, the one workload that is (user decision 2026-12-18, phase 05.3 D-13): whoever can publish a release already decides what runs in prod, RBAC objects included, since the releases carry ClusterRoles. The accepted findings of `prod-0-flux.yaml` (`KSV-0111`, `KSV-0036`, `KSV-0041`, `KSV-0046`, `KSV-0049`, `KSV-0125`) are in `shared/configs/supply-chain/.trivyignore.yaml`.

## The history store's identities

The admin, whose keys are in the Secret `seaweedfs-credentials`, is the processor's and the upkeep's, which write and delete. It may do everything, on both of the store's APIs.

`history-reader`, whose keys are in the Secret `history-reader-credentials`, is the history reader's. [`s3.json`](../../deploy/base/seaweedfs/s3.json) gives it two actions: read the bucket `history` (`Read:history`) and load a table (`s3tables:GetTable:history`). On nonprod on 2026-12-24 a table commit, a table create, a PUT and a DELETE of an object with its keys were each answered 403, while a table load was 200. [`test_history_store_identity_integration.py`](../../services/refinement-processor/src/refinement_processor/tests/integration/test_history_store_identity_integration.py) holds these refusals and that of a table drop.

What stays open: the reader's keys read every object of the bucket `history`, not its two tables only, and the processor's and the upkeep's pods still hold the admin keys.

## Public packages

The packages on ghcr.io that a release pushes to (`console-server`, `hfp-feed-ingest`, `refinement-processor` and the release `manifests`) are public, so the server holds no registry token (user decision 2026-12-18, phase 05.3 D-14; a public package cannot be made private again). `console-client`, the page's image until Phase 06.2, stays public with its old images and is no longer pushed to or scanned. Anybody can read the images and the rendered manifests. `scripts/cluster/deploy/publish.fish` refuses a release that holds a Secret; the history keys are made on the server by `mise run prod:bootstrap` and are in no release.

## The page on Vercel

Prod's page is `https://hsl-rudvlad473.vercel.app`, built by Vercel from the branch `console-prod` ([how it follows a release](PROD.md#the-page-on-vercel)).

- Who can move it: the job `page` of `gate.yml`, and whoever can push to the repository. As `services/console-client/vercel.json` stands, Vercel builds no other branch for that project (its `ignoreCommand` and `git.deploymentEnabled`), so what visitors get is what the job moved the branch to, a commit that passed the gate, unless a person moved it by hand.
- The job `page` holds `contents: write` and no `id-token`, so it cannot sign a release. It checks nothing out and uses no action: `gh api` calls that name one fixed branch (the move, and a comparison with that branch when the move is refused or the wait runs out), and `curl` of the public page, whose answer is only searched for the commit.
- That scope is wider than the job needs, since GitHub has none for one branch: it can write any branch and tag. A push with a workflow's own token starts no workflow, so it cannot publish a release by moving `main`.
- Both settings files are in the branch that is built, so a commit can change what Vercel builds. The job moves `console-prod` to such a commit only after it passed the gate. Vercel builds on the push itself and does not wait for the gate, so this does not hold for `console-nonprod`, or for another branch whose own `vercel.json` enables it. Neither reaches prod's visitors, since the domain follows `console-prod`. Whether Vercel's protection against builds from a fork is on was not read ([settings only in Vercel](PROD.md#the-project)).
- Vercel holds no secret of ours: the project's variables are the server's public address, the branch name and a build switch. We hold no token of Vercel's: it follows the branch through its GitHub App.
- The server allows that one origin (`PLATFORM_PAGE_URL` in `deploy/overlays/prod/4-services/`): another site's page gets 403 on `/api/`. This is a rule for browsers only; a client that sends no `Origin` is answered, as the API is public.
- The page's `connect-src` names both environments' servers (`vercel.json` is one file for both).
- The server serves no page. Every answer of it carries `default-src 'none'; frame-ancestors 'none'`, and its `/` redirects to the one configured address, keeping the query and taking no target from the request.

## Signed releases

Every release from `0.23.0` on is signed with `cosign`, keyless, by the job `publish` of `.github/workflows/gate.yml` on `main` (phase 05.3 D-17). `scripts/cluster/deploy/publish.fish` pushes the release under the tag `candidate`, signs its digest, reads the signature back and only then tags the version.

- Flux in `hsl-prod` applies a release only when its signature was issued by GitHub's token service to `gate.yml` on `refs/heads/main` of `RudVlad473/transit-feed-platform` (`deploy/overlays/prod/0-flux/ocirepository.yaml`). The cluster holds no key.
- The images are covered through the signed render, which names each one by digest.
- The user accepted on 2026-12-18 that the job holds `id-token: write` and that each release gets an entry in Sigstore's public transparency log, naming the repository, the workflow and the commit.
- Not covered: a step inside that job, which holds the token that signs.
- Not covered, accepted by the user on 2026-12-20: the version tag is not signed. Whoever can write the package can give a higher version to an older signed release, and Flux would apply it. That is a rollback to a release the workflow signed, not arbitrary code, and writing the package takes the repository's credentials.
- Releases up to `0.21.0`, the last unsigned one, are refused, so a rollback can only go to a signed release.
- If the identity has to change (a renamed workflow, a moved repository), prod refuses every release until the corrected file is applied by hand, with the tunnel open (`mise run nonprod:open`): `kubectl --context hsl-prod apply --server-side --force-conflicts -f deploy/overlays/prod/0-flux/ocirepository.yaml`. `prod:bootstrap` does not do it, because it applies `0-flux` only while the Kustomization `release` is not Ready. A renamed workflow also needs a [higher version number](PROD.md#if-the-signing-identity-changes).

## Published ports

Docker's daemon default is set in `/etc/docker/daemon.json`, written before Docker is installed. k3d's own default is `0.0.0.0`, which put the API on every interface of the host (the API still wants a client certificate). After the reboot of 2026-12-09 only port 22 was reachable from the developer's machine.

The only container that publishes on the public address is the front proxy `hsl-front-proxy`, on ports 80 and 443. Docker publishes them past the firewall's input chain, which accepts SSH only, because a published port bypasses it. `scripts/cluster/lifecycle/front_proxy.fish` names them with `0.0.0.0`; Docker's loopback default and the explicit loopback addresses of the k3d files keep every cluster port on loopback.

- It runs Traefik, the image pinned in `deploy/base/traefik`, with a read-only root, every capability dropped, `no-new-privileges`, uid 10001, 256 MiB of memory and no swap, and no API, dashboard or certificate resolver. Its routes, `deploy/server/front-proxy/routes.yaml`, are mounted read-only.
- It ends no TLS and reads no PROXY header from a client. It leads to Traefik's node ports (`hsl-front`), which are published nowhere, and the gate's exposure check fails when the rendered overlays expose a service other than `console-server` and `traefik`.
- It is on three Docker networks and on neither k3d network (`deploy/server/front-proxy/networks.yaml`, phase 05.3 D-19): `hsl-front-public`, which it alone joins and which carries its published ports and its default route, and the internal `hsl-front-nonprod` and `hsl-front-prod`, each shared with one cluster's node only. `mise run prod:bootstrap` fails when the proxy's networks, or the members of any of the three, differ from the file.
- From it, ports 5000 and 6443 were closed on every address of every other container, the two nodes' addresses on its own networks aside (read on 2026-12-18; prose only, the bootstrap checks membership, not reach). From the k3d networks, where it was before, it opened port 6443 of both nodes and both serverlbs, and listed the repositories of nonprod's registry `hsl-registry`, which asks for no credential.
- Each Traefik believes a PROXY header only from the proxy's two fixed addresses, one on each cluster's network, and the gate step `front-proxy-trust` holds its flags equal to the networks file.
- Not covered: whoever takes the proxy over reaches the following (read from it on 2026-12-18; prose only, no test re-checks it).
  - On each node, Traefik's node ports 30180 and 30443; the Kubernetes API (6443) and the kubelet (10250), which both answered 401 without a credential; and the console's node port 30080, which answers without one, so a request there passes none of Traefik's limits.
  - The server's SSH port, on the gateway of each of these networks. SSH takes keys only.
  - The internet, through `hsl-front-public`.
  - Any visitor address it cares to claim to either Traefik.
