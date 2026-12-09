# Register the schema subjects and check their compatibility. Source this file; it is not run. The
# working directory is the repository root, the registry's Deployment is ready and $cluster_context
# names its cluster.
#
# Why this stays a script (04-28, after 04-36's reading of the Gradle plugin
# com.github.imflog.kafka-schema-registry-gradle-plugin 2.7.0, from its README and not run;
# recorded answer Q4c 1, which the orchestrator gave under the user's standing instruction, not
# the user's own reply): the plugin's tasks would replace only the HTTP calls of
# manage_schema_registry.py. The port-forward and the retry on the registry's 500 "leader is
# unknown" below are not part of it, and the deploy's registration would start a JVM. No plugin
# was installed or pinned.

# The registry is ClusterIP only, so the registration reaches it through a port-forward that lives
# for these two calls and is stopped whatever their result. Status 0 when both succeeded.
function register_subjects --argument-names namespace
    set -l registry_port 18081
    if test -n "$(ss -H -ltn "sport = :$registry_port")"
        echo "local port $registry_port is in use; the registration would talk to whatever holds it" >&2
        return 1
    end
    kubectl --context $cluster_context -n $namespace port-forward svc/schema-registry $registry_port:8081 >/dev/null 2>&1 &
    set -l forward_pid $last_pid
    set -l registry_url http://127.0.0.1:$registry_port
    set -l registry_ready 0
    for attempt in (seq 1 60)
        if curl -fsS -o /dev/null $registry_url/subjects 2>/dev/null
            set registry_ready 1
            break
        end
        sleep 1
    end
    set -l registry_status 1
    if test $registry_ready -eq 1
        # GET /subjects answers before the registry has elected its leader, and a config update in
        # that window is answered 500 "leader is unknown" (50004). Both calls are idempotent, so the
        # pair is retried for up to a minute.
        for attempt in (seq 1 6)
            set registry_status 0
            uv run scripts/cluster/deploy/manage_schema_registry.py register-all --registry-url $registry_url; or set registry_status 1
            if test $registry_status -eq 0
                uv run scripts/cluster/deploy/manage_schema_registry.py check-compat --registry-url $registry_url; or set registry_status 1
            end
            test $registry_status -eq 0; and break
            echo "      registration attempt $attempt of 6 failed; retrying in 10 s" >&2
            sleep 10
        end
    else
        echo "the registry did not answer GET /subjects through the port-forward within 60 s" >&2
    end
    kill $forward_pid 2>/dev/null
    return $registry_status
end
