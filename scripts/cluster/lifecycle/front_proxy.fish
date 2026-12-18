# The front proxy of netcup-hsl, the one holder of the server's ports 80 and 443.
#
# The container hsl-front-proxy runs outside both clusters, on both k3d networks, and picks a cluster
# by host name (deploy/front-proxy/routes.yaml). `prod.fish bootstrap` calls
# ensure_front_proxy under the cluster lock. Source this file after state.fish and tunnel.fish, from
# the repository root; it is not run.
#
# The routes file is mounted with its directory and watched, so a change to it needs no new container.
# The container is made again only when its image or run arguments change: their sha256 is its label
# hsl.front-proxy.spec.
#
# Not docker compose: `docker compose up -d` makes the same create-or-recreate decision from a file,
# but compose is not on netcup-hsl, and adding it is a new pinned package in
# scripts/server/bootstrap.sh, so a new approval, for one container whose decision the label makes.
#
# A new serverlb of nonprod has no public port (deploy/k3d/cluster.yaml). One made before the front
# proxy still publishes 80 and 443, and they are released here.
#
# Tried on the server: the release of the ports from a serverlb that held both and the first create,
# and a second run, which left the container alone (both 2026-12-18). With ssh stubbed only: a stopped
# container, a changed image, a container with no label. Not tried: a failed release or create, and so
# the way back, a changed routes file, a server reboot, a cluster deleted with the proxy on its
# network.

# Usage: ensure_front_proxy, from the repository root.
function ensure_front_proxy
    set -l manifest deploy/base/traefik/deployment.yaml
    # The image of the clusters' Traefik: one pin.
    set -l image (yq -e -r '.spec.template.spec.containers[] | select(.name == "traefik") | .image' $manifest)
    or return 1
    # Before any port is released, so a failed pull leaves the public URL as it was.
    ssh $cluster_host "docker image inspect $image >/dev/null 2>&1 || docker pull -q $image >/dev/null"
    or return 1
    install_front_proxy_routes deploy/front-proxy/routes.yaml; or return 1
    release_serverlb_public_ports; or return 1
    run_front_proxy $image; and wait_for_front_proxy; and return 0
    print_front_proxy_way_back
    return 1
end

# Written beside the file and moved over it, so the watching proxy never reads half a file.
function install_front_proxy_routes --argument-names routes
    set -l directory /etc/hsl-front-proxy
    set -l file $directory/(path basename $routes)
    ssh $cluster_host "cat $file 2>/dev/null" | cmp -s - $routes; and return 0
    echo "      writing $file"
    ssh $cluster_host "install -d -m 0755 $directory && cat >$file.new && chmod 0644 $file.new && mv $file.new $file" <$routes
end

# k3d replaces the serverlb container to change its ports, so nonprod's API drops for a moment. The
# new one starts from k3d's stock template, which is enough: the front proxy reaches the node itself,
# not through the serverlb.
function release_serverlb_public_ports
    set -l bindings (ssh $cluster_host "docker inspect -f '{{json .HostConfig.PortBindings}}' k3d-hsl-serverlb")
    or return 1
    set -l published (printf '%s\n' $bindings | yq -p json -oy -r '.[][].HostPort'); or return 1
    set -l released
    contains -- 80 $published; and set -a released --port-delete 0.0.0.0:80:30180
    contains -- 443 $published; and set -a released --port-delete 0.0.0.0:443:30443
    test (count $released) -gt 0; or return 0
    echo "      releasing the public ports of nonprod's serverlb"
    ssh $cluster_host "k3d node edit k3d-hsl-serverlb $released"; or return 1
    set -l deadline (math (date +%s) + 120)
    while test (date +%s) -lt $deadline
        kubectl --context $cluster_context get --raw /readyz --request-timeout=5s >/dev/null 2>&1; and return 0
        sleep 2
    end
    echo "nonprod's Kubernetes API did not answer in 120 s; look at: ssh $cluster_host docker logs k3d-hsl-serverlb" >&2
    print_front_proxy_way_back
    return 1
end

function run_front_proxy --argument-names image
    # 0.0.0.0 written out: the daemon binds a published port to loopback otherwise
    # (scripts/server/bootstrap.sh). No --api and no certificate resolver.
    set -l run_arguments \
        --restart unless-stopped \
        -p 0.0.0.0:80:8000 -p 0.0.0.0:443:8443 \
        --network k3d-hsl --network k3d-hsl-prod \
        --read-only --cap-drop ALL --security-opt no-new-privileges --user 10001:10001 \
        --memory 256m --memory-swap 256m \
        --log-opt max-size=10m --log-opt max-file=3 \
        --volume /etc/hsl-front-proxy:/etc/traefik/dynamic:ro \
        $image \
        --global.checknewversion=false \
        --global.sendanonymoususage=false \
        --entrypoints.web.address=:8000 \
        --entrypoints.websecure.address=:8443 \
        --providers.file.directory=/etc/traefik/dynamic \
        --providers.file.watch=true
    set -l spec (printf '%s\n' $run_arguments | sha256sum | string split -f1 ' '); or return 1

    set -l present (ssh $cluster_host "docker ps -a --filter 'name=^hsl-front-proxy\$' --format '{{.State}} {{.Label \"hsl.front-proxy.spec\"}}'")
    or return 1
    if test "$present" = "running $spec"
        echo "      the front proxy runs as wanted"
        return 0
    end
    if string match -q -- "* $spec" "$present"
        echo "      starting the front proxy"
        ssh $cluster_host "docker start hsl-front-proxy" >/dev/null
        return
    end
    if test -n "$present"
        echo "      removing the front proxy: its image or run arguments changed"
        ssh $cluster_host "docker rm -f hsl-front-proxy" >/dev/null; or return 1
    end
    echo "      creating the front proxy"
    ssh $cluster_host "docker run -d --name hsl-front-proxy --label hsl.front-proxy.spec=$spec $run_arguments" >/dev/null
end

# A handshake curl accepts is nonprod's Traefik answering with its certificate, through the public
# port. Its status does not matter here.
function wait_for_front_proxy
    set -l url https://nonprod.hsl-rudvlad473.duckdns.org/
    set -l deadline (math (date +%s) + 60)
    while test (date +%s) -lt $deadline
        if curl -s -o /dev/null --max-time 5 $url
            echo "      the front proxy serves $url"
            return 0
        end
        sleep 2
    end
    echo "no TLS handshake with nonprod's certificate at $url in 60 s; look at: ssh $cluster_host docker logs hsl-front-proxy" >&2
    return 1
end

function print_front_proxy_way_back
    echo "to give nonprod its public ports back:" >&2
    echo "  ssh $cluster_host 'docker rm -f hsl-front-proxy; k3d node edit k3d-hsl-serverlb --port-add 0.0.0.0:80:30180 --port-add 0.0.0.0:443:30443'" >&2
    echo "  then check out the commit before the one that added deploy/front-proxy/ and run: mise run nonprod:deploy" >&2
end
