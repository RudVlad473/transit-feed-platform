# The front proxy of netcup-hsl, the one holder of the server's ports 80 and 443.
#
# The container hsl-front-proxy runs outside both clusters and picks a cluster by host name
# (deploy/front-proxy/routes.yaml). It is on the three networks of deploy/front-proxy/networks.yaml
# and on neither k3d network, from which it reached nonprod's registry with no credential (read on
# the server, 2026-12-18). `prod.fish bootstrap` calls ensure_front_proxy and nonprod's deploy
# ensure_front_network, both under the cluster lock. Source this file after state.fish and
# tunnel.fish, from the repository root; it is not run.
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
# Tried on the server (all 2026-12-18): the release of the ports from a serverlb that held both and
# the first create; the three networks made and the nodes connected; the proxy made again on them,
# for changed run arguments; a second bootstrap and a nonprod deploy, which left it all alone; and,
# against a wrong copy of the networks file, a network that differs, one the file lacks, a missing node
# and a wrong member. With ssh stubbed only: a stopped container, a changed image, a container with no
# label. Not tried: a failed release or create, and so the way back, a server reboot, a node made new
# by a cluster create.

set -g front_networks_file deploy/front-proxy/networks.yaml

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
    set -l networks (yq -e -r '.networks[].name' $front_networks_file); or return 1
    for network in $networks
        ensure_front_network $network; or return 1
    end
    release_serverlb_public_ports; or return 1
    run_front_proxy $image; and wait_for_front_proxy
    or begin
        print_front_proxy_way_back
        return 1
    end
    # A difference fails the stage and leaves the serving proxy alone.
    check_front_isolation
end

# Make the network <name> of networks.yaml when the server has none, and connect its node to it. A
# network that differs from the file is left as it is and fails: removing it would take the proxy or
# the node off it, an outage. Usage: ensure_front_network <name>, from the repository root.
function ensure_front_network --argument-names name
    set -l wanted (env NETWORK=$name yq -r '.networks[] | select(.name == strenv(NETWORK)) | [.internal, .subnet, .gateway, .ipRange] | join(" ")' $front_networks_file)
    or return 1
    # yq joins the values of no entry into an empty line and exits 0.
    if test -z "$wanted"
        echo "$front_networks_file has no network $name" >&2
        return 1
    end
    set -l node (env NETWORK=$name yq -r '.networks[] | select(.name == strenv(NETWORK)) | .node // ""' $front_networks_file)
    or return 1

    set -l present (ssh $cluster_host "docker network ls --filter 'name=^$name\$' --format '{{.Name}}'")
    or return 1
    if test -n "$present"
        set -l found (ssh $cluster_host "docker network inspect -f '{{.Internal}} {{range .IPAM.Config}}{{.Subnet}} {{.Gateway}} {{.IPRange}}{{end}}' $name")
        or return 1
        if test "$found" != "$wanted"
            echo "the network $name is [$found] (internal, subnet, gateway, IP range), and $front_networks_file says [$wanted]" >&2
            return 1
        end
    else
        set -l values (string split ' ' -- $wanted)
        set -l options --driver bridge --subnet $values[2] --gateway $values[3] --ip-range $values[4]
        test $values[1] = true; and set -a options --internal
        echo "      creating the network $name"
        ssh $cluster_host "docker network create $options $name" >/dev/null; or return 1
    end

    test -n "$node"; or return 0
    # Read from the node: a network's own member list names running containers only.
    set -l joined (ssh $cluster_host "docker inspect -f '{{range \$network, \$settings := .NetworkSettings.Networks}}{{\$network}} {{end}}' $node")
    or begin
        set -l task prod:bootstrap
        test $node = k3d-hsl-server-0; and set task nonprod:deploy
        echo "no container $node on $cluster_host; make it with: mise run $task" >&2
        return 1
    end
    contains -- $name (string split -n ' ' -- $joined); and return 0
    echo "      connecting $node to $name"
    ssh $cluster_host "docker network connect $name $node"
end

# Fail, naming each difference, unless the proxy is on exactly the networks of networks.yaml and each
# of them holds the proxy, its node and no other container, stopped ones included.
# Usage: check_front_isolation, from the repository root.
function check_front_isolation
    set -l names (yq -e -r '.networks[].name' $front_networks_file); or return 1
    set -l proxy_networks (ssh $cluster_host "docker inspect -f '{{range \$network, \$settings := .NetworkSettings.Networks}}{{\$network}} {{end}}' hsl-front-proxy")
    or return 1
    set -l differs 0
    require_front_names "hsl-front-proxy is on" "$proxy_networks" "$names"; or set differs 1
    for name in $names
        set -l node (env NETWORK=$name yq -r '.networks[] | select(.name == strenv(NETWORK)) | .node // ""' $front_networks_file)
        or return 1
        set -l members (ssh $cluster_host "docker ps -a --filter network=$name --format '{{.Names}}'")
        or return 1
        require_front_names "the network $name holds" "$members" "hsl-front-proxy $node"; or set differs 1
    end
    test $differs = 0
    and echo "      the front proxy's networks and their members are as $front_networks_file says"
end

# Compare two lists of names, each one space-separated string, in any order.
# Usage: require_front_names <what> <found> <wanted>
function require_front_names --argument-names what found wanted
    set -l sorted_found (string split -n ' ' -- $found | sort)
    set -l sorted_wanted (string split -n ' ' -- $wanted | sort)
    test "$sorted_found" = "$sorted_wanted"; and return 0
    echo "$what [$sorted_found], and $front_networks_file says [$sorted_wanted]" >&2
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
    # The network without a proxyAddress carries the default route and so the published ports.
    set -l networks (yq -e -r '.networks[] | "name=" + .name + ((select(has("proxyAddress")) | ",ip=" + .proxyAddress) // ",gw-priority=1")' $front_networks_file)
    or return 1
    set -l network_arguments
    for network in $networks
        set -a network_arguments --network $network
    end
    set -l run_arguments \
        --restart unless-stopped \
        -p 0.0.0.0:80:8000 -p 0.0.0.0:443:8443 \
        $network_arguments \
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
    echo "to put the front proxy back on the k3d networks, check out the commit before the one that added" >&2
    echo "  $front_networks_file and run: mise run prod:bootstrap" >&2
    echo "to give nonprod its public ports back, on a server whose serverlb published them before the front proxy:" >&2
    echo "  ssh $cluster_host 'docker rm -f hsl-front-proxy; k3d node edit k3d-hsl-serverlb --port-add 0.0.0.0:80:30180 --port-add 0.0.0.0:443:30443'" >&2
    echo "  then check out the commit before the one that added deploy/front-proxy/ and run: mise run nonprod:deploy" >&2
end
