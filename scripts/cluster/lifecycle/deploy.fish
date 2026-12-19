# `cluster.fish deploy`. Source this file after state.fish and tunnel.fish; it is not run.
#
# Run from this machine: open the tunnel, create the nonprod cluster on netcup-hsl
# (deploy/server/k3d/cluster.yaml, set up first by scripts/server/bootstrap.sh) or start it, and write the
# kubeconfig context hsl-nonprod here. Then apply the Strimzi operator and the platform, wait for
# them, register the schema subjects, create the flag `live-feed`, off, when the flag service has none
# (an existing flag stays as it is), create the history store's keys and its table bucket `history`
# when they are absent, and let Skaffold (skaffold.yaml) build the services and the test
# broker from the working tree on the server's Docker, push them and deploy them. Then apply the public
# front, Traefik and its routes. The server's public ports are not the cluster's: the front proxy holds
# them, which `mise run prod:bootstrap` sets up (front_proxy.fish). The deploy connects the node to the
# network it shares with the proxy, and touches neither the proxy nor prod's network. It ends only when
# the ingest's newest broker_selected line names the broker the flag asks for and a vehicle position
# has reached the console stream. It holds the cluster lock and refuses, with status 1, while that is
# taken.
#
# The context ($cluster_context) must not start with "k3d-": Skaffold takes such a context for a local
# cluster and imports images instead of pushing them.
#
# Tried: no cluster, a running cluster, a stopped one, a held cluster lock, a deploy with `live-feed`
# off and one with it on, the history keys and bucket created and then left
# alone by the next deploy, a new memory size on a running cluster (the node stopped once, Kafka came
# back empty, and that deploy failed its status check on the ingest; the next one passed), and stage 3
# through k3d_cluster.fish over the running cluster. Not tried: a server reboot, a create that fails
# halfway, creating this cluster through k3d_cluster.fish (prod's was), a build that fails, an ingest
# that names another broker than the flag asks for, no vehicle position at the end of a deploy, a
# bucket list or create that fails.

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
    source (status dirname)/k3d_cluster.fish; or exit 1
    source (status dirname)/history_store.fish; or exit 1
    source (status dirname)/front_proxy.fish; or exit 1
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
    set -l config deploy/server/k3d/cluster.yaml
    ensure_k3d_cluster hsl $config; or exit 1
    cap_k3d_node_memory hsl $config; or exit 1
    # A node that a create made new is not on the front proxy's network.
    ensure_front_network hsl-front-nonprod; or exit 1
    write_k3d_context hsl $config $cluster_context; or exit 1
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
    create_history_credentials $cluster_context $namespace; or begin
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
