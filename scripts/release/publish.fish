#!/usr/bin/env fish
# Publish one release of prod: render every stage under deploy/overlays/prod/ into a directory of its
# own and push them as one OCI artifact to ghcr.io, which Flux in hsl-prod pulls
# (deploy/overlays/prod/0-flux/ocirepository.yaml).
#
#   fish scripts/release/publish.fish <version>
#
# It reads GITHUB_SHA, GITHUB_SERVER_URL and GITHUB_REPOSITORY, expects `docker login ghcr.io` to
# have run, and prints one line `released oci://...:<version>@<digest>`. Exit status 2 for a missing
# argument or variable, 1 on a failure.
#
# No mise task: only the job publish of .github/workflows/gate.yml runs it. A release published from a
# person's machine would ship something no gate run passed (phase 05.3 D-08), and the Constitution
# gives a task to what a person runs and none to the rest of scripts/.
#
# Why a script: `flux push artifact` alone pushes one directory and renders nothing; `skaffold render`
# writes one combined file for one overlay path; `run:` lines of a workflow can be run only in CI.

if test (count $argv) -ne 1; or test -z "$argv[1]"; or test -z "$GITHUB_SHA"; or test -z "$GITHUB_SERVER_URL"; or test -z "$GITHUB_REPOSITORY"
    echo "usage: publish.fish <version>, with GITHUB_SHA, GITHUB_SERVER_URL and GITHUB_REPOSITORY set" >&2
    exit 2
end
# Not $version: fish keeps its own version there, read-only, and the release would carry that.
set -l release_version $argv[1]
cd (path resolve (status dirname)/../..); or exit 1

set -g release_scratch (mktemp -d); or exit 1
# A CI runner has no trash-put, and there the directory goes with the runner.
function remove_release_scratch --on-event fish_exit
    command -q trash-put; and trash-put $release_scratch
end

set -l stages deploy/overlays/prod/*/
if test (count $stages) -eq 0
    echo "publish.fish: no stage under deploy/overlays/prod/" >&2
    exit 1
end
for stage in $stages
    set -l rendered $release_scratch/(path basename $stage)/manifests.yaml
    mkdir (path dirname $rendered); or exit 1
    kustomize build $stage >$rendered; or exit 1
    if not test -s $rendered
        echo "publish.fish: $stage rendered nothing" >&2
        exit 1
    end
end

# The artifact becomes public (phase 05.3 D-14), so no Secret may be in it.
set -l secrets (yq -N -r 'select(.kind == "Secret") | filename + ": " + .metadata.name' $release_scratch/*/manifests.yaml)
or exit 1
if test (count $secrets) -gt 0
    printf 'publish.fish: a render holds a Secret: %s\n' $secrets >&2
    exit 1
end

# ghcr.io refuses capitals in a name.
set -l artifact oci://ghcr.io/(string lower -- $GITHUB_REPOSITORY)/manifests:$release_version
set -l pushed (flux push artifact $artifact --path=$release_scratch \
    --source=$GITHUB_SERVER_URL/$GITHUB_REPOSITORY --revision=main@sha1:$GITHUB_SHA --output json)
or exit 1
set -l digest (printf '%s\n' $pushed | yq -p json -oy -r '.digest'); or exit 1
if not string match -qr '^sha256:[0-9a-f]{64}$' -- "$digest"
    echo "publish.fish: flux push artifact named no digest: $pushed" >&2
    exit 1
end
echo "released $artifact@$digest"
