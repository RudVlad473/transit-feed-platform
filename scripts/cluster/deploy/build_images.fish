#!/usr/bin/env fish
# Build the first-party images from the repository root:
#
#   fish scripts/cluster/deploy/build_images.fish [SERVICE...]
#
# The gate (--images, --scan, --full) builds with it, on this machine and in CI, and the integration
# tests run images it built. The nonprod cluster's images are built by Skaffold on the server
# (skaffold.yaml), not by this script.
#
# With no argument it builds every image; with service names, only those. Every build context is the
# repository root, because the services need schemas/. Run it from there. A rebuild with no change is
# served from Docker's layer cache.
#
# One line per image: the build's own output is written to build/image-<service>.log and shown only
# when the build fails, because a task pane that scrolls a hundred lines of Docker steps hides the
# stage the script is in.

mkdir -p build; or exit 1

set -l services $argv
# Every service with a Dockerfile is a first-party image; check_image_digests.py reads the same list.
if test (count $services) -eq 0
    for dockerfile in services/*/Dockerfile
        set -a services (path basename (path dirname $dockerfile))
    end
    test (count $services) -gt 0; or begin
        echo "no services/*/Dockerfile found: run it from the repository root" >&2
        exit 1
    end
end

for service in $services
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
