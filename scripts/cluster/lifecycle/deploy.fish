# `cluster.fish deploy`. Source this file after state.fish and tunnel.fish; it is not run.
#
# Run from this machine: open the tunnel, create the nonprod cluster on netcup-hsl
# (deploy/k3d/cluster.yaml, set up first by scripts/server/bootstrap.sh) or start it, and write the
# kubeconfig context hsl-nonprod here. Then apply the Strimzi operator and the platform, wait for
# them, register the schema subjects, create the flag `live-feed`, off, when the flag service has none
# (an existing flag stays as it is), create the history store's keys and its table bucket `history`
# when they are absent, and let Skaffold (skaffold.yaml) build the services and the test
# broker from the working tree on the server's Docker, push them and deploy them. Then apply the public
# front, Traefik and its routes; the serverlb's two public ports are published before any of this. It
# ends only when the ingest's newest broker_selected line names the broker the flag asks for and a
# vehicle position has reached the console stream. It holds the cluster lock and refuses, with status 1,
# while that is taken.
#
# The context ($cluster_context) must not start with "k3d-": Skaffold takes such a context for a local
# cluster and imports images instead of pushing them.
#
# Tried: no cluster, a running cluster, a stopped one, a held cluster lock, a deploy with `live-feed`
# off and one with it on, the two public ports added to a running cluster, the serverlb's template
# written and then left alone by the next deploy, the history keys and bucket created and then left
# alone by the next deploy, a new memory size on a running cluster (the node stopped once, Kafka came
# back empty, and that deploy failed its status check on the ingest; the next one passed). Not tried:
# a server reboot, a create that fails halfway, a new cluster
# with the public ports and the template, a build that fails, an ingest that names
# another broker than the flag asks for, no vehicle position at the end of a deploy, putting the stock
# template back, a bucket list or create that fails. Not checked: nginx rejecting a changed template
# over an earlier one of ours keeps the earlier configuration and passes.

# Write the server's client credentials into this machine's kubeconfig, entry by entry. The fetched
# file names its entries k3d-hsl, while the context here is hsl-nonprod, so it is never merged.
# $scratch receives the client key; the caller empties it.
function _write_nonprod_context --argument-names scratch
    ssh $cluster_host 'k3d kubeconfig get hsl' >$scratch/kubeconfig; or return 1
    set -l server (yq -e '.clusters[0].cluster.server' $scratch/kubeconfig); or return 1
    if test "$server" != https://127.0.0.1:6550
        echo "the server's kubeconfig names $server, not the tunnelled https://127.0.0.1:6550" >&2
        echo "the cluster was created from another config; see deploy/k3d/cluster.yaml" >&2
        return 1
    end
    set -l files ca.crt client.crt client.key
    set -l fields '.clusters[0].cluster."certificate-authority-data"' \
        '.users[0].user."client-certificate-data"' '.users[0].user."client-key-data"'
    for position in 1 2 3
        yq -e $fields[$position] $scratch/kubeconfig | base64 -d >$scratch/$files[$position]
        set -l result $pipestatus
        if test "$result" != "0 0"
            echo "could not read $files[$position] from the server's kubeconfig" >&2
            return 1
        end
    end
    kubectl config set-cluster $cluster_context --server=$server \
        --certificate-authority=$scratch/ca.crt --embed-certs=true; or return 1
    kubectl config set-credentials $cluster_context --client-certificate=$scratch/client.crt \
        --client-key=$scratch/client.key --embed-certs=true; or return 1
    kubectl config set-context $cluster_context --cluster=$cluster_context --user=$cluster_context
end

# A serverlb that just started or was replaced takes a moment to pass the API through.
function wait_for_api
    set -l deadline (math (date +%s) + 120)
    while test (date +%s) -lt $deadline
        kubectl --context $cluster_context get --raw /readyz --request-timeout=5s >/dev/null 2>&1; and return 0
        sleep 2
    end
    echo "the Kubernetes API did not answer in 120 s; look at: ssh $cluster_host docker logs k3d-hsl-serverlb" >&2
    return 1
end

# Ports 80 and 443 of the server's public address lead to Traefik's node ports. A new cluster has
# them from deploy/k3d/cluster.yaml. An older one gets them from `k3d node edit`, which replaces the
# serverlb container and so drops the API for a moment; publishing on the server node instead would
# need a new cluster, and with it new claims.
function publish_public_ports
    set -l bindings (ssh $cluster_host "docker inspect -f '{{json .HostConfig.PortBindings}}' k3d-hsl-serverlb"); or return 1
    set -l published (printf '%s\n' $bindings | yq -p json -oy -r '(."30180/tcp", ."30443/tcp") | .[] | .HostIp + ":" + .HostPort'); or return 1
    test "$published" = "0.0.0.0:80 0.0.0.0:443"; and return 0
    echo "      publishing ports 80 and 443 on the serverlb"
    ssh $cluster_host 'k3d node edit k3d-hsl-serverlb --port-add 0.0.0.0:80:30180 --port-add 0.0.0.0:443:30443'; or return 1
    wait_for_api
end

# The stock serverlb hides the visitor's address: it forwards TCP with no PROXY protocol. So each
# deploy writes deploy/k3d/serverlb-nginx.tmpl into it when its template differs, keeping the stock
# one beside it, and puts the stock one back when the result is not the two directives and an API that
# answers. A replaced serverlb container (the port edit above) starts from the stock one again.
# No existing means does this: --lb-config-override sets only the values the template reads, k3d has
# no PROXY protocol option, and Traefik cannot recover an address the proxy dropped.
function send_visitor_address
    set -l template /etc/confd/templates/nginx.tmpl
    ssh $cluster_host "docker exec k3d-hsl-serverlb cat $template" | cmp -s - deploy/k3d/serverlb-nginx.tmpl
    set -l compared $pipestatus
    test "$compared" = "0 0"; and return 0
    if test $compared[1] -ne 0
        echo "cannot read the serverlb's template" >&2
        return 1
    end
    # The image's own tags: a container that `k3d node edit` made names its image by id only.
    set -l tags (ssh $cluster_host "docker image inspect -f '{{join .RepoTags \" \"}}' \$(docker inspect -f '{{.Image}}' k3d-hsl-serverlb)"); or return 1
    if not contains -- ghcr.io/k3d-io/k3d-proxy:5.9.0 (string split ' ' -- "$tags")
        echo "the serverlb runs '$tags', and deploy/k3d/serverlb-nginx.tmpl is the template of k3d-proxy 5.9.0" >&2
        return 1
    end
    echo "      writing the serverlb's template: PROXY protocol on the two public ports"
    ssh $cluster_host "docker exec k3d-hsl-serverlb sh -c 'test -e $template.stock || cp $template $template.stock'"; or return 1
    ssh $cluster_host "docker exec -i k3d-hsl-serverlb sh -c 'cat >$template'" <deploy/k3d/serverlb-nginx.tmpl
    and ssh $cluster_host 'docker restart k3d-hsl-serverlb' >/dev/null
    and wait_for_proxy_protocol
    and wait_for_api
    and return 0
    echo "the serverlb did not come up with the new template; putting the stock one back" >&2
    ssh $cluster_host "docker start k3d-hsl-serverlb >/dev/null && docker exec k3d-hsl-serverlb cp $template.stock $template && docker restart k3d-hsl-serverlb >/dev/null"
    and wait_for_api
    return 1
end

# The new configuration is there a few seconds after the restart, when confd has rendered it.
function wait_for_proxy_protocol
    set -l deadline (math (date +%s) + 60)
    set -l directives 0
    while test (date +%s) -lt $deadline
        set directives (ssh $cluster_host "docker exec k3d-hsl-serverlb nginx -T 2>/dev/null | grep -c 'proxy_protocol on;'")
        test "$directives" = 2; and return 0
        sleep 2
    end
    echo "the serverlb's configuration holds proxy_protocol $directives times, not 2" >&2
    return 1
end

# Keys made once and piped to kubectl, so none is printed or shows in a process's arguments.
function create_history_credentials --argument-names namespace
    set -l found (kubectl --context $cluster_context -n $namespace get secret seaweedfs-credentials --ignore-not-found -o name); or return 1
    test -z "$found"; or return 0
    set -l access_key (openssl rand -hex 20); or return 1
    set -l secret_key (openssl rand -hex 20); or return 1
    printf 'AWS_ACCESS_KEY_ID=%s\nAWS_SECRET_ACCESS_KEY=%s\n' $access_key $secret_key |
        kubectl --context $cluster_context -n $namespace create secret generic seaweedfs-credentials --from-env-file=/dev/stdin
end

# SeaweedFS 4.57: `weed server` creates no table bucket, and creating an existing one fails.
function create_history_bucket --argument-names namespace
    set -l weed_shell kubectl --context $cluster_context -n $namespace exec -i deploy/seaweedfs -- weed shell -master=127.0.0.1:9333
    set -l account -account 000000000000
    set -l buckets (echo "s3tables.bucket -list $account" | $weed_shell); or return 1
    if contains -- 'Name: history' $buckets
        echo "      the table bucket history exists"
        return 0
    end
    echo "s3tables.bucket -create -name history $account" | $weed_shell
end

# The ingest logs a broker_selected line at the start and at each switch, so only the newest one says
# which broker it reads now. An image that does not know TEST_ENVIRONMENT ignores it, stays on HSL's
# broker and logs no such line, so a missing line fails too. Usage: ingest_names_broker <on|off>,
# the value of the flag `live-feed`.
function ingest_names_broker --argument-names flag
    set -l lines (kubectl --context $cluster_context -n $cluster_namespace logs deploy/hfp-feed-ingest); or return 1
    # `count` first, so an empty log never leaves `string match` without an operand, where it can
    # read standard input instead.
    set -l selected
    count $lines >/dev/null; and set selected (string match -- '*"event": "broker_selected"*' $lines)
    set -l pattern '*"event": "broker_selected", "host": "mosquitto", *"test_environment": "true"*'
    test $flag = on; and set pattern '*"event": "broker_selected", "host": "mqtt.hsl.fi", *'
    if not string match -q -- $pattern "$selected[-1]"
        echo "live-feed is $flag, and the ingest's newest broker_selected line does not name that broker: $selected[-1]" >&2
        return 1
    end
    echo "      live-feed is $flag: $selected[-1]"
end

# Readiness does not prove the subscription exists, so publish until a report reaches the console
# stream. The limit is the health limit, because a deploy may have just restarted the processor.
# With live-feed on the ingest does not read the warm-up, and HSL's own reports pass the probe.
function wait_for_test_ingest
    set -l deadline (math (date +%s) + $cluster_health_limit)
    while test (date +%s) -lt $deadline
        if cluster_stream_carries_position
            echo "      a vehicle position reached the console stream"
            return 0
        end
        sleep 2
    end
    echo "no vehicle position reached the console stream in $cluster_health_limit s" >&2
    echo "look at: kubectl --context $cluster_context -n $cluster_namespace get pods, then deploy again" >&2
    return 1
end

function cluster_deploy
    # fish cannot hold a lock itself, so the run restarts under flock.
    if not set -q HSL_DEPLOY_HOLDS_CLUSTER_LOCK
        set -lx HSL_DEPLOY_HOLDS_CLUSTER_LOCK 1
        run_holding_cluster_lock $cluster_cli deploy
        exit $status
    end

    set -l namespace $cluster_namespace
    set -l started (date +%s)
    for part in stages waits registry_subjects
        source (status dirname)/../deploy/$part.fish; or exit 1
    end
    source (status dirname)/feed_flag.fish; or exit 1
    set -g stage_total 13

    stage 1 "preflight"
    require_tools kubectl kustomize skaffold docker uv yq ssh curl ss openssl trash-put
    ssh -o BatchMode=yes $cluster_host true; or begin
        echo "cannot log in to $cluster_host with a key; check ~/.ssh/config" >&2
        exit 1
    end

    stage 2 "tunnel"
    tunnel_open; or exit 1

    stage 3 "nonprod cluster hsl on $cluster_host"
    ssh $cluster_host 'install -d -m 0700 /root/hsl && cat >/root/hsl/cluster.yaml' <deploy/k3d/cluster.yaml
    or exit 1
    if ssh $cluster_host 'k3d cluster list hsl' >/dev/null 2>&1
        echo "      the cluster exists"
    else
        ssh $cluster_host 'k3d cluster create --config /root/hsl/cluster.yaml'; or exit 1
    end
    # k3d caps the memory but leaves as much swap again. Checked on every run, so a run that stopped
    # right after the create is repaired by the next one.
    set -l limits (ssh $cluster_host "docker inspect -f '{{.HostConfig.Memory}} {{.HostConfig.MemorySwap}}' k3d-hsl-server-0")
    or exit 1
    if test "$limits" != "8589934592 8589934592"
        ssh $cluster_host 'docker update --memory 8g --memory-swap 8g k3d-hsl-server-0'; or exit 1
    end
    # The kubelet caps the pods at the size in the meminfo file k3d wrote at the create, which
    # `docker update` leaves alone. 8589934 is what k3d writes for serversMemory 8g. Stopped before
    # the write, so a failed run is retried; the start below brings the cluster back.
    set -l meminfo /root/.config/k3d/.k3d-hsl-server-0/meminfo
    set -l seen (ssh $cluster_host "head -n 1 $meminfo")
    or exit 1
    if test "$seen" != "MemTotal: 8589934 kB"
        ssh $cluster_host "k3d cluster stop hsl && printf 'MemTotal: 8589934 kB\nSwapTotal: 0 kB' >$meminfo"
        or exit 1
    end
    set -l balancer (ssh $cluster_host "docker inspect -f '{{.State.Status}}' k3d-hsl-serverlb")
    or exit 1
    if test "$balancer" != running
        ssh $cluster_host 'k3d cluster start hsl'; or exit 1
    end
    set -l scratch (mktemp -d); or exit 1
    _write_nonprod_context $scratch
    set -l written $status
    # Emptied before the move: the trash is never emptied by itself, and these held the client key.
    for file in $scratch/*
        echo -n >$file
    end
    trash-put $scratch; or exit 1
    test $written -eq 0; or exit 1
    # After the context is written: both wait for the API through it.
    publish_public_ports; or exit 1
    send_visitor_address; or exit 1
    kubectl --context $cluster_context wait --for=condition=Ready node --all --timeout=120s; or exit 1

    stage 4 "Strimzi operator"
    kustomize build deploy/overlays/nonprod/1-operators | kubectl --context $cluster_context apply --server-side --force-conflicts -f -
    set -l stage $pipestatus
    if test "$stage" != "0 0"
        echo "operator stage failed (kustomize, kubectl exit codes: $stage)" >&2
        exit 1
    end
    for crd in kafkas.kafka.strimzi.io kafkanodepools.kafka.strimzi.io kafkatopics.kafka.strimzi.io ingressroutes.traefik.io middlewares.traefik.io
        kubectl --context $cluster_context wait --for=condition=Established crd/$crd --timeout=120s; or exit 1
    end
    wait_or_dump $namespace kubectl --context $cluster_context -n $namespace rollout status deploy/strimzi-cluster-operator --timeout=300s

    stage 5 "platform"
    # Before the apply: the history store's pod reads it.
    create_history_credentials $namespace; or begin
        echo "could not create the Secret seaweedfs-credentials" >&2
        exit 1
    end
    kustomize build deploy/overlays/nonprod/2-platform | kubectl --context $cluster_context apply --server-side --force-conflicts -f -
    set stage $pipestatus
    if test "$stage" != "0 0"
        echo "platform stage failed (kustomize, kubectl exit codes: $stage)" >&2
        exit 1
    end

    stage 6 "waiting for Kafka, the Schema Registry, Prometheus, Fluent Bit, Flipt and SeaweedFS"
    wait_or_dump $namespace kubectl --context $cluster_context -n $namespace wait kafka/hsl --for=condition=Ready --timeout=900s
    wait_or_dump $namespace kubectl --context $cluster_context -n $namespace wait kafkatopic/hfp.vehicle-position.v1 kafkatopic/hfp.vehicle-position.clean.v1 kafkatopic/hfp.stop-event.v1 --for=condition=Ready --timeout=300s
    # After a stop and start the two waits above return at once on the Ready status Kafka had before the
    # stop, so this rollout, whose init container waits for Kafka, has to cover the whole Kafka restart:
    # it gets the same 900 s as the Kafka wait (a restart took over 5 minutes, which 300 s failed).
    wait_or_dump $namespace kubectl --context $cluster_context -n $namespace rollout status deploy/schema-registry --timeout=900s
    wait_or_dump $namespace kubectl --context $cluster_context -n $namespace rollout status statefulset/prometheus --timeout=300s
    wait_or_dump $namespace kubectl --context $cluster_context -n $namespace rollout status daemonset/fluent-bit --timeout=300s
    wait_or_dump $namespace kubectl --context $cluster_context -n $namespace rollout status deploy/flipt --timeout=300s
    wait_or_dump $namespace kubectl --context $cluster_context -n $namespace rollout status deploy/seaweedfs --timeout=300s

    stage 7 "history bucket"
    create_history_bucket $namespace; or begin
        echo "history bucket stage failed" >&2
        exit 1
    end

    stage 8 "schema registry subjects"
    register_subjects $namespace; or begin
        echo "schema registry stage failed" >&2
        exit 1
    end

    stage 9 "live-feed flag"
    seed_live_feed_flag; or begin
        echo "live-feed flag stage failed" >&2
        exit 1
    end

    stage 10 "services: build on $cluster_host, push, deploy"
    # DOCKER_HOST on this command only: everything else on this machine keeps its own Docker.
    env DOCKER_HOST=ssh://$cluster_host skaffold run --kube-context $cluster_context --label skaffold.dev/run-id=nonprod
    or begin
        echo "services stage failed (skaffold run)" >&2
        exit 1
    end

    stage 11 "public front"
    kustomize build deploy/overlays/nonprod/4-front | kubectl --context $cluster_context apply --server-side --force-conflicts -f -
    set stage $pipestatus
    if test "$stage" != "0 0"
        echo "public front stage failed (kustomize, kubectl exit codes: $stage)" >&2
        exit 1
    end
    wait_or_dump hsl-front kubectl --context $cluster_context -n hsl-front rollout status deploy/traefik --timeout=300s

    stage 12 "broker"
    set -l flag (read_live_feed_flag); or exit 1
    ingest_names_broker $flag; or exit 1
    wait_for_test_ingest; or exit 1

    stage 13 "state"
    kubectl --context $cluster_context get node; or exit 1
    kubectl --context $cluster_context -n $namespace get pods; or exit 1
    kubectl --context $cluster_context -n hsl-front get pods; or exit 1
    finish_stages
    echo "deployed in "(math (date +%s) - $started)" s"
    echo "console: $cluster_console_url"
end
