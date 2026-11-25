#!/usr/bin/env fish
# Build the first-party images from the repository root: the end-to-end test (tests/e2e) and the
# cluster use the same two. Plan 01-16 adds the console-client image and the import into k3d.
# Every build context is the repository root, so run it from there.

docker build -f services/hfp-feed-ingest/Dockerfile -t hfp-feed-ingest:dev .
or exit 1
docker build -f services/console-server/Dockerfile -t console-server:dev .
or exit 1
