#!/usr/bin/env fish
# Check that the cluster serves the console bundle that a build of the working tree produces.
# On 2026-11-29 the page showed an old build because the cluster served a stale image and the
# browser kept the HTML; this fetches the page from the published host port, builds the client,
# and compares the two sets of `/assets/index-*.js` and `index-*.css` names (they carry a content
# hash, so equal names mean equal bundles).
#
# Exit 0 and one line: the names match. Exit 1, naming both sets: they differ. Exit 2: the check
# did not run (the cluster does not answer, the page names no bundle, or the build failed); a check
# that did not run is not a pass. It takes no argument and rebuilds only services/console-client/dist.
#
# Why this script stays (04-26, after 04-36's trial; user answer Q7): `cluster.fish deploy` already
# tags each image by Skaffold's inputDigest and waits for the rollout, and in the four runs of the
# trial a deploy left no stale bundle. The trial did not try a deploy that failed or was skipped,
# and this check is what shows the cluster still serves an old bundle in that case.

if test (count $argv) -ne 0
    echo "usage: check_console_assets.fish (no argument)" >&2
    exit 2
end

set -l root (path resolve (status dirname)/../../..)
or begin
    echo "cannot resolve the repository root from "(status dirname) >&2
    exit 2
end

# The host port the cluster publishes (deploy/k3d/cluster.yaml).
set -l port (string match -rg '127\.0\.0\.1:([0-9]+):' <$root/deploy/k3d/cluster.yaml)
if test -z "$port"
    echo "no 127.0.0.1:<port>:<nodeport> mapping found in deploy/k3d/cluster.yaml" >&2
    exit 2
end

# The bundle names in a page: `index-<hash>.js` and `index-<hash>.css` under /assets/, sorted.
# Status 1 for an empty page, before `string match` is left without an operand, where it can read
# standard input instead.
function asset_names
    count $argv >/dev/null; or return 1
    string match -rag '/assets/(index-[A-Za-z0-9_-]+\.(?:js|css))' -- $argv | sort -u
end

set -l served (curl -sS --fail --max-time 10 -H 'Cache-Control: no-cache' http://127.0.0.1:$port/)
or begin
    echo "the cluster did not answer on http://127.0.0.1:$port/; nothing was checked" >&2
    exit 2
end
set -l served_names (asset_names $served)
if test (count $served_names) -ne 2
    echo "the page at http://127.0.0.1:$port/ names "(count $served_names)" index-*.js or index-*.css files, expected 2; nothing was checked" >&2
    exit 2
end

pnpm --dir $root/services/console-client run build >&2
or begin
    echo "the console build failed; nothing was checked" >&2
    exit 2
end
set -l built_names (asset_names (cat $root/services/console-client/dist/index.html))
if test (count $built_names) -ne 2
    echo "dist/index.html names "(count $built_names)" index-*.js or index-*.css files, expected 2; nothing was checked" >&2
    exit 2
end

if test "$served_names" = "$built_names"
    echo "match: the cluster serves $served_names"
    exit 0
end
echo "differ: the cluster serves $served_names; the build has $built_names" >&2
exit 1
