#!/usr/bin/env fish
# Build the three first-party images from the repository root: the end-to-end test (tests/e2e) uses
# the first two, the cluster (scripts/cluster/up_cluster.fish) all three. Every build context is the
# repository root, because the console-client bundle compiles contracts/ and the services need
# schemas/. Run it from there. A rebuild with no change is served from Docker's layer cache.

docker build -f services/hfp-feed-ingest/Dockerfile -t hfp-feed-ingest:dev .
or exit 1
docker build -f services/console-server/Dockerfile -t console-server:dev .
or exit 1
docker build -f services/console-client/Dockerfile -t console-client:dev .
or exit 1
