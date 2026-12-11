#!/usr/bin/env fish
# Schema compatibility gate: register every recorded subject (phase 1, 3 or 4) twice in a throwaway registry and
# check its compatibility with scripts/cluster/deploy/schema_registry.py. Exit 0 clean, 1 on
# a violation, 2 when nothing could be checked (no docker or uv, or the containers did not become
# healthy).
#
# The baseline is the schema at SCHEMA_BASELINE_REF (else HEAD), which the registry script reads
# itself. A working-tree schema that breaks it is refused by the registry in register-all;
# check-compat then holds that each subject has its own recorded mode.
#
# Why this stays a script (04-28, after 04-36's reading of the Gradle plugin
# com.github.imflog.kafka-schema-registry-gradle-plugin 2.7.0, from its README and not run;
# recorded answer Q4c 1, which the orchestrator gave under the user's standing instruction, not
# the user's own reply): the plugin tests local schemas against the registry's stored ones, but
# the README does not mention seeding an empty registry with the schema at a git ref
# (SCHEMA_BASELINE_REF), which is what lets this gate compare a change on a fresh registry, and
# no plugin task reads a subject's mode back. The throwaway compose Kafka and registry are also
# outside it. No plugin was installed or pinned.

set -l root (git rev-parse --show-toplevel); or exit 2
cd $root; or exit 2

if not command -q uv
    echo "check_schema_compat: uv is not on PATH, so nothing was checked" >&2
    exit 2
end
if not command -q docker; or not docker compose version >/dev/null; or not docker info >/dev/null
    echo "check_schema_compat: docker or docker compose does not answer, so nothing was checked" >&2
    exit 2
end

set -g compose docker compose --project-name schema-compat-(date +%s)-$fish_pid \
    --file scripts/checks/schema-compat.compose.yaml

function check_registry
    if not $compose up --detach --wait --wait-timeout 180
        $compose logs --tail 40 >&2
        echo "check_schema_compat: Kafka and the registry did not become healthy, so nothing was checked" >&2
        return 2
    end
    set -l address ($compose port schema-registry 8081)
    if test $status -ne 0 -o -z "$address"
        echo "check_schema_compat: no host port for the registry, so nothing was checked" >&2
        return 2
    end
    set -l registry_script uv run scripts/cluster/deploy/schema_registry.py
    set -l registry --registry-url http://$address

    # The cluster start runs register-all on every start, so a second run must answer the same ids.
    set -l first ($registry_script register-all $registry)
    if test $status -ne 0
        echo "FAIL schema-compat: register-all failed; the reason is above" >&2
        return 1
    end
    set -l second ($registry_script register-all $registry)
    if test $status -ne 0
        echo "FAIL schema-compat: the second register-all failed; the reason is above" >&2
        return 1
    end
    if test -z "$first" -o "$first" != "$second"
        echo "FAIL schema-compat: registering twice answered '$first' and then '$second'" >&2
        return 1
    end
    printf 'registered twice: %s\n' $first

    if not $registry_script check-compat $registry
        echo "FAIL schema-compat: check-compat" >&2
        return 1
    end
end

# A handler stops fish from dying of the signal, so the removal below is still reached.
set -g compat_interrupted 0
function _on_stop_signal --on-signal INT --on-signal TERM
    set -g compat_interrupted 1
end

check_registry
set -l result $status

if not $compose down --volumes --remove-orphans --timeout 10
    echo "check_schema_compat: the containers could not be removed; run: $compose down --volumes" >&2
    test $result -eq 0; and set result 2
end
if test $compat_interrupted -ne 0
    echo "check_schema_compat: interrupted, so the result does not count" >&2
    exit 2
end
if test $result -eq 0
    echo "check_schema_compat: every subject registered twice under one id and is compatible"
end
exit $result
