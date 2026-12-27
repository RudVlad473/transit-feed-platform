# Deliver prod with Flux, from signed releases of rendered manifests on ghcr.io

Status: accepted 2026-12-18. Phase 05.3 decisions D-07 to D-10 and D-13 to D-15, D-17 and D-18, made or approved by the user on 2026-12-18. Closes C-041 of `docs/stack/DEFERRED.md`, ahead of its recorded trigger (D-10). Flux and a GitOps approach were the user's suggestion.

## Context

Prod is a second k3d cluster, `hsl-prod`, beside nonprod's on netcup-hsl. Nonprod is deployed by a command from the developer's working tree, uncommitted work included. Prod has to take what passed the gate on `main`, with no hand step and no key to the server held by GitHub.

## Considered Options

- **Flux in prod pulling OCI releases from ghcr.io (chosen, D-07, D-08).** Pros: the server pulls, so GitHub holds no key to it; what is applied is the render the pinned Kustomize made in CI, with images by digest; nonprod is unchanged. Cons: two controllers more on a shared server, a publish job, and a public registry.
- **`flux bootstrap` from the Git repository.** Not taken: it needs a Git credential in the cluster.
- **GitHub Actions deploying over SSH.** Not taken: it puts a key to the server into GitHub.
- **Flux on both clusters.** Not taken: nonprod would lose its deploy of uncommitted work.
- **A moving tag such as `latest` instead of versions.** Not taken: by GitHub's documentation, the order of runs in a concurrency group is not guaranteed, so the tag could move backwards.

## Decision

**Release.** After the job `gate` of `.github/workflows/gate.yml` passes on a push to `main`, the job `publish` runs `scripts/cluster/deploy/publish.fish`. Every such push is a release.

- Each first-party image is tagged with Skaffold's digest of its build inputs. A tag the registry holds is reused; any other is built, scanned and pushed. So a release restarts no pod whose image inputs did not change.
- Each folder of `deploy/overlays/prod/` is rendered into its own directory with the images by digest, and the renders are pushed as one OCI artifact. The script refuses a render that holds a Secret, a `dev` tag, a first-party image without a digest or `imagePullPolicy: Never`, a published image that no stage runs, and a `0-flux` that would let Flux apply an unsigned release.
- The version is `0.<run number of gate.yml>.0`, and prod's `OCIRepository` takes the highest.

**Signature (D-17).** The artifact is pushed under the tag `candidate`, signed by digest with `cosign`, keyless, read back, and only then given its version. Flux applies only a release signed by `gate.yml` on `refs/heads/main` of this repository. The cluster holds no key.

**Stages.** Flux in prod is `source-controller` and `kustomize-controller` alone, vendored in `deploy/base/flux/` and pinned by digest (D-15). One `Kustomization` per stage, ordered by `dependsOn` (D-09): `operators`, `platform`, `jobs`, `services`, `front`; `release` applies Flux's own stage, the order included, so a change of it ships as a release.

- `platform` counts Ready by health expressions on `Kafka` and `KafkaTopic`, because a custom resource with no status yet otherwise counts as ready.
- `jobs` holds the Job `schema-registration`, annotated `force` so that a release which changes it makes it again.
- The history table bucket is **not** a Job, unlike D-09's wording: a `postStart` hook of prod's SeaweedFS makes it. `weed shell` needs ports that listen on `127.0.0.1` only, and the S3 Tables call from another pod made a bucket owned by account `admin` instead of `000000000000` (probed on nonprod, 2026-12-18; prose only).
- Set up once by `mise run prod:bootstrap`, not by a release: the cluster, the front proxy, the namespace and the history keys, and the first install of Flux.

**Data and prune.** Every claim, Namespace, CustomResourceDefinition, `Kafka`, `KafkaNodePool` and `KafkaTopic` in a prod stage is marked `prune: disabled`, so no release deletes it by dropping it. The gate step `no-prunable-data-in-prod` holds this.

**Public packages (D-14).** The five packages on ghcr.io (the four first-party images and `manifests`) are public, so the server holds no registry token. A public package cannot be made private again; the user accepted that. Since 2026-12-27 a release has three first-party images: the page's, `console-client`, is no longer built (ADR-tech-0030), and its package stays with its old images.

**`cluster-admin` (D-13).** `kustomize-controller` keeps the `cluster-admin` binding of Flux's standard install, the one exception to the rule that no workload is bound to it. The user's reasoning: whoever can publish a release already decides what runs in prod. The releases carry ClusterRoles (Strimzi, Prometheus), so a narrower role would need `bind` and `escalate` and would be close to admin, with a list to keep; applying cluster-wide objects by a setup script would take operator and CRD upgrades out of the pipeline.

**Scanner findings (D-18).** The HIGH findings of Flux's two images are accepted in `shared/configs/supply-chain/.trivyignore.yaml` until 2027-01-31, and `KSV-0125` for ghcr.io until the dates there.

**Rollback** is `git revert` and a push: an ordinary release, one gate run later, about 30 to 45 minutes. Rollback was **not exercised** in this phase. A revert is an ordinary release, which every release of this phase exercised, but no release that undid an earlier one ran, so watch the first one through the `Kustomizations`' conditions. A faster path, retagging an older artifact with a higher version, is not built. Its trigger: a bad release that cannot wait one gate run.

## Consequences

- A push to `main` reaches prod with no hand step, a documentation-only push included. Keeping a change out of prod means not pushing it to `main`.
- `.github/workflows/gate.yml` cannot be renamed casually. Its run number orders the releases and restarts with a new file, and its path is part of the signing identity. After a rename, both the identity in `ocirepository.yaml` and the version scheme have to move ([PROD.md](../../engineering-practices/PROD.md#if-the-signing-identity-changes)).
- Not covered by the signature: the version tag. Whoever can write the package can give a higher version to an older signed release, and Flux would apply it. Reasoned from how Flux verifies the digest a tag resolves to; not tried.
- Not covered: a step inside the `publish` job, which holds the token that signs. Each release also gets an entry in Sigstore's public transparency log.
- Dropping a claim or a topic from the manifests deletes nothing, so it also cleans up nothing: it stays until removed by hand.
- Flux's controllers and CLI are one pin to move together: the vendored export, the two image digests and `flux2` in `mise.toml`.
- A rollback does not remove registered schema versions.
- Unwind trigger: the packages can no longer be public, which would put registry tokens on the server and in CI, or a change to prod needs an order or a hand step that `Kustomization` dependencies cannot express.
- Exit cost: the stages are plain Kustomize renders. A deploy script like nonprod's would replace Flux, and the publish job, the signature and the six `Kustomization` files would go. Estimated days.

Sources:
- `.planning/phases/05.3-prod-environment/05.3-RESEARCH.md`, "Pattern 3", "Versioning and rollback" and "Decision the user must take" (this repository).
- `.planning/phases/05.3-prod-environment/05.3-01-SUMMARY.md` to `05.3-04-SUMMARY.md`, `05.3-06-SUMMARY.md` and `05.3-10-SUMMARY.md`: the releases, the stage order, the unchanged-image reuse and the signature readings (this repository).
- `.planning/phases/05.3-prod-environment/05.3-CONTEXT.md`: the user's decisions (this repository).
- [SECURITY.md](../../engineering-practices/SECURITY.md#signed-releases).
