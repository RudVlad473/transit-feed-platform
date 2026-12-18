#!/usr/bin/env fish
# Publish one release of prod: publish the first-party images the stages under deploy/overlays/prod/
# name, render every stage into a directory of its own with those images by digest, and push the
# renders as one OCI artifact to ghcr.io, which Flux in hsl-prod pulls
# (deploy/overlays/prod/0-flux/ocirepository.yaml). The artifact is pushed under the tag `candidate`,
# signed by digest with cosign, keyless (phase 05.3 D-17), its signature is read back, and only then
# does that digest get the version as its tag. It refuses, before anything is built or pushed, a
# deploy/overlays/prod/0-flux that would let Flux apply an unsigned release.
#
#   fish scripts/cluster/deploy/publish.fish <version>
#
# An image is tagged with Skaffold's digest of its build inputs (skaffold.yaml). A tag the registry
# already holds is reused, so a release restarts no pod whose image inputs did not change; any other
# is built, scanned (trivy.yaml) and only then pushed.
#
# It reads GITHUB_SHA, GITHUB_SERVER_URL, GITHUB_REPOSITORY, GITHUB_WORKFLOW_REF,
# ACTIONS_ID_TOKEN_REQUEST_URL and ACTIONS_ID_TOKEN_REQUEST_TOKEN, expects `docker login ghcr.io` to
# have run, and prints one line `image <name> <reused|built> <reference>@<digest>` for each image,
# one line `signed <repository>/manifests@<digest>` and one line
# `released oci://...:<version>@<digest>`. Exit status 2 for a missing argument or variable, 1 on a
# failure.
#
# No mise task: only the job publish of .github/workflows/gate.yml runs it. A release published from a
# person's machine would ship something no gate run passed (phase 05.3 D-08), and the Constitution
# gives a task to what a person runs and none to the rest of scripts/.
#
# Why a script: `flux push artifact` alone pushes one directory and renders nothing; `skaffold render`
# writes one combined file for one overlay path; `run:` lines of a workflow can be run only in CI.

# The token is checked before any work: without it, cosign 3.1.6 started a device login and waited
# for a person (tried 2026-12-18; prose only, since a re-check would sit waiting on that login).
if test (count $argv) -ne 1; or test -z "$argv[1]"; or test -z "$GITHUB_SHA"; or test -z "$GITHUB_SERVER_URL"; or test -z "$GITHUB_REPOSITORY"; or test -z "$GITHUB_WORKFLOW_REF"; or test -z "$ACTIONS_ID_TOKEN_REQUEST_URL"; or test -z "$ACTIONS_ID_TOKEN_REQUEST_TOKEN"
    echo "usage: publish.fish <version>, with GITHUB_SHA, GITHUB_SERVER_URL, GITHUB_REPOSITORY, GITHUB_WORKFLOW_REF, ACTIONS_ID_TOKEN_REQUEST_URL and ACTIONS_ID_TOKEN_REQUEST_TOKEN set (the job needs id-token: write)" >&2
    exit 2
end
# Not $version: fish keeps its own version there, read-only, and the release would carry that.
set -l release_version $argv[1]
cd (path resolve (status dirname)/../../..); or exit 1

# The release carries 0-flux, so publishing one without the check would switch it off in prod.
set -l flux_stage (kustomize build deploy/overlays/prod/0-flux); or exit 1
set -l verified (printf '%s\n' $flux_stage | yq -N -r 'select(.kind == "OCIRepository" and .metadata.name == "release") | select(.spec.verify.provider == "cosign" and (.spec.verify.matchOIDCIdentity | length) > 0) | .metadata.name')
or exit 1
if test "$verified" != release
    echo "publish.fish: the release is refused: deploy/overlays/prod/0-flux lets Flux apply an unsigned release (phase 05.3 D-17)" >&2
    exit 1
end

set -g release_scratch (mktemp -d); or exit 1
# A CI runner has no trash-put, and there the directory goes with the runner.
function remove_release_scratch --on-event fish_exit
    command -q trash-put; and trash-put $release_scratch
end

# The digest the registry holds for a tag; status 1 when the read fails. Through `json`: buildx 0.30.1
# answers `{{.Manifest.Digest}}` with its whole text report.
function registry_digest --argument-names tagged
    set -l manifest (docker buildx imagetools inspect $tagged --format '{{json .Manifest}}'); or return 1
    printf '%s\n' $manifest | yq -p json -oy -r '.digest'
end

set -l stages deploy/overlays/prod/*/
if test (count $stages) -eq 0
    echo "publish.fish: no stage under deploy/overlays/prod/" >&2
    exit 1
end

# ghcr.io refuses capitals in a name.
set -l repository ghcr.io/(string lower -- $GITHUB_REPOSITORY)

set -l named (yq -N -r '.images[].name' deploy/overlays/prod/*/kustomization.yaml); or exit 1
set -l images (printf '%s\n' $named | sort -u)
if test -z "$images"
    echo "publish.fish: no stage under deploy/overlays/prod/ names an image" >&2
    exit 1
end

set -l tags (skaffold build -q --dry-run); or exit 1
set -l image_settings
set -l published
for image in $images
    set -l tag (printf '%s\n' $tags | env IMAGE=$image yq -p json -oy -r '.builds[] | select((.imageName | sub(".*/"; "")) == strenv(IMAGE)) | .tag | sub(".*:"; "")')
    if not string match -qr '^[0-9a-f]{64}$' -- "$tag"
        echo "publish.fish: skaffold build --dry-run named no input digest for $image; it printed: $tags" >&2
        exit 1
    end
    set -l reference $repository/$image
    set -l outcome reused
    # A tag the registry does not hold, and any other failed read, builds the image.
    set -l digest (registry_digest $reference:$tag)
    if test $status -ne 0
        set outcome built
        fish scripts/cluster/deploy/build_images.fish $image; or exit 1
        trivy image --quiet --scanners vuln,secret $image:dev; or exit 1
        docker tag $image:dev $reference:$tag; or exit 1
        docker push --quiet $reference:$tag; or exit 1
        set digest (registry_digest $reference:$tag); or exit 1
    end
    if not string match -qr '^sha256:[0-9a-f]{64}$' -- "$digest"
        echo "publish.fish: the registry named no digest for $reference:$tag: $digest" >&2
        exit 1
    end
    echo "image $image $outcome $reference@$digest"
    set -a image_settings $image=$reference@$digest
    set -a published $reference@$digest
end

# The digests go into a copy of deploy/, so git keeps the `dev` tags.
mkdir $release_scratch/source $release_scratch/release; or exit 1
cp -r deploy $release_scratch/source/; or exit 1
for stage in $stages
    pushd $release_scratch/source/$stage; or exit 1
    kustomize edit set image $image_settings; or exit 1
    popd
    set -l rendered $release_scratch/release/(path basename $stage)/manifests.yaml
    mkdir (path dirname $rendered); or exit 1
    kustomize build $release_scratch/source/$stage >$rendered; or exit 1
    if not test -s $rendered
        echo "publish.fish: $stage rendered nothing" >&2
        exit 1
    end
end
set -l renders $release_scratch/release/*/manifests.yaml

# The artifact becomes public (phase 05.3 D-14), so no Secret may be in it.
set -l secrets (yq -N -r 'select(.kind == "Secret") | filename + ": " + .metadata.name' $renders)
or exit 1
if test (count $secrets) -gt 0
    printf 'publish.fish: a render holds a Secret: %s\n' $secrets >&2
    exit 1
end

# Every first-party image goes out by digest and every published one is used; prod's nodes hold no
# image of their own, so nothing may wait for one (`dev`, `Never`).
set -l first_party (path dirname services/*/Dockerfile | path basename)
set -l run_images (yq -N -r '.. | select(tag == "!!map" and has("image")) | .image | select(tag == "!!str")' $renders); or exit 1
set -l never (yq -N -r '.. | select(tag == "!!map" and has("imagePullPolicy")) | .imagePullPolicy | select(. == "Never")' $renders); or exit 1
set -l refused
for reference in $run_images
    set -l name (string replace -r '@.*' '' -- $reference | string replace -r ':[^/]*$' '' | string replace -r '.*/' '')
    if string match -qr ':dev($|@)' -- $reference
        set -a refused "$reference has the tag dev"
    else if contains -- $name $first_party; and not string match -qr '@sha256:[0-9a-f]{64}$' -- $reference
        set -a refused "$reference has no digest"
    end
end
for reference in $published
    contains -- $reference $run_images; or set -a refused "$reference is published and no stage runs it"
end
if test (count $never) -gt 0
    set -a refused (count $never)" containers have imagePullPolicy Never"
end
if test (count $refused) -gt 0
    printf 'publish.fish: the release is refused: %s\n' $refused >&2
    exit 1
end

# `candidate` is no version, so Flux's ref.semver never selects it, and a release whose signing fails
# gets no version at all.
set -l pushed (flux push artifact oci://$repository/manifests:candidate --path=$release_scratch/release \
    --source=$GITHUB_SERVER_URL/$GITHUB_REPOSITORY --revision=main@sha1:$GITHUB_SHA --output json)
or exit 1
set -l digest (printf '%s\n' $pushed | yq -p json -oy -r '.digest'); or exit 1
if not string match -qr '^sha256:[0-9a-f]{64}$' -- "$digest"
    echo "publish.fish: flux push artifact named no digest: $pushed" >&2
    exit 1
end

# By digest: Flux verifies the digest the version's tag resolves to.
cosign sign --yes --oidc-provider github-actions $repository/manifests@$digest; or exit 1
# Read back from ghcr.io before any version points at the digest.
cosign verify $repository/manifests@$digest \
    --certificate-identity "$GITHUB_SERVER_URL/$GITHUB_WORKFLOW_REF" \
    --certificate-oidc-issuer https://token.actions.githubusercontent.com >/dev/null
or exit 1
echo "signed $repository/manifests@$digest"

# Tagged by digest, so the version goes to what was signed, whatever `candidate` names by now.
flux tag artifact oci://$repository/manifests@$digest --tag $release_version; or exit 1
echo "released oci://$repository/manifests:$release_version@$digest"
