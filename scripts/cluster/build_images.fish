#!/usr/bin/env fish
# Build the four first-party images from the repository root: the end-to-end test (tests/e2e) uses
# the first two, the cluster (scripts/cluster/up_cluster.fish) all four. Every build context is the
# repository root, because the services need schemas/. Run it from there. A rebuild with no change is served from Docker's layer cache.
#
# One line per image: the build's own output is written to build/image-<service>.log and shown only
# when the build fails, because a task pane that scrolls a hundred lines of Docker steps hides the
# stage the script is in.

mkdir -p build; or exit 1

for service in hfp-feed-ingest console-server console-client mosquitto
    set -l log build/image-$service.log
    set -l started (date +%s)
    echo "      building $service:dev"
    docker build -f services/$service/Dockerfile -t $service:dev . >$log 2>&1
    or begin
        echo "      $service build failed; the end of $log:" >&2
        tail -n 40 $log >&2
        exit 1
    end
    echo "      built $service:dev in "(math (date +%s) - $started)" s (log: $log)"
end
