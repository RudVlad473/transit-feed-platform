# `cluster.fish store -- <command>` and `prod.fish store -- <command>`: run a command that reaches the
# history store of the named cluster. Source this file after state.fish; it is not run. The entry point
# opens the tunnel first.
#
# The command is an external program (run through env). Its environment gets AWS_ACCESS_KEY_ID,
# AWS_SECRET_ACCESS_KEY, AWS_DEFAULT_REGION, AWS_ENDPOINT_URL_S3 (the store's S3 API) and CATALOG_URI
# (its Iceberg catalog), the last two on local ports the system picks, through one port-forward that
# lives as long as the command. The status is the command's; 1 when the store cannot be reached, and
# then the command is not run.
#
# No cluster lock: a deploy that replaces the store's pod ends the forward, and the command has to be
# started again. The keys are the store's admin keys, so a command can write and delete. The forward is
# killed after the command, also after an INT, TERM or HUP; a SIGKILL of this script can leave it behind.
#
# The one forward can stall (seen on nonprod on 2026-12-23, and no test holds it): Spark reading through
# it leaves response streams unread, and every stream of that one connection then waits; `aws s3 cp`
# stalled it once too. A stalled forward does not recover, a new one works. What helped was to copy the
# files at low concurrency and read them locally.
#
# Tried against nonprod on 2026-12-24: DuckDB with inspect/history.sql (the two tables, a count, a write
# refused), `aws s3 ls`, a command's own status, no kubeconfig context, and a Ctrl-C and a closed terminal
# with DuckDB open, each of which broke with its protection taken out (setsid, the HUP handler). With a
# stand-in kubectl: a forward that ends at once, a Secret without the keys. On prod: only the two tables
# listed through DuckDB, and a process list beside nonprod's forward.
# Not tried: Spark or a large `aws s3 cp` through the forward, the store's pod replaced while a command
# runs, TERM, a signal during the setup, SIGKILL.

set -g history_store_forward_limit 30

# Usage: run_with_history_store <context> <command> [args...]
function run_with_history_store
    set -l context $argv[1]
    set -l command $argv[2..-1]
    set -l unreachable "the history store of $context could not be reached, so the command was not run; its pods: mise run "(string replace hsl- '' -- $context)":status"

    # A handler stops fish from dying of these, so the kill of the forward is still reached. The forward
    # is outside the terminal's process group (setsid, below), so the terminal's signals never reach it.
    set -g history_store_stop_requested 0
    function _on_history_store_stop --on-signal INT --on-signal TERM --on-signal HUP
        set -g history_store_stop_requested 1
    end

    set -l secret (timeout 30 kubectl --context $context -n $cluster_namespace get secret seaweedfs-credentials -o yaml)
    or begin
        echo "cannot read the Secret seaweedfs-credentials in $context" >&2
        echo $unreachable >&2
        return 1
    end
    # Decoded only after the read is known to be good: yq decodes a missing value into garbage, status 0.
    set -l keys (printf '%s\n' $secret | yq '(.data.AWS_ACCESS_KEY_ID, .data.AWS_SECRET_ACCESS_KEY) | select(. != null) | @base64d')
    if test (count $keys) -ne 2
        echo "the Secret seaweedfs-credentials in $context does not hold the two keys" >&2
        echo $unreachable >&2
        return 1
    end

    # setsid: a terminal sends Ctrl-C to its whole process group, and kubectl ends on a SIGINT even when
    # it was started with it ignored, so a Ctrl-C that stops a query in DuckDB would end the forward too.
    set -l log (mktemp); or return 1
    setsid kubectl --context $context -n $cluster_namespace port-forward --address 127.0.0.1 \
        svc/seaweedfs :8333 :8181 >$log 2>&1 &
    set -l forward_pid $last_pid

    set -l s3_port
    set -l catalog_port
    set -l deadline (math (date +%s) + $history_store_forward_limit)
    while test (date +%s) -lt $deadline; and test $history_store_stop_requested -eq 0
        set s3_port (string match -rg '^Forwarding from 127\.0\.0\.1:([0-9]+) -> 8333$' <$log)
        set catalog_port (string match -rg '^Forwarding from 127\.0\.0\.1:([0-9]+) -> 8181$' <$log)
        test -n "$s3_port" -a -n "$catalog_port"; and break
        kill -0 $forward_pid 2>/dev/null; or break
        sleep 0.2
    end
    set -l listening no
    if test -n "$s3_port" -a -n "$catalog_port"
        set listening yes
    else
        cat $log >&2
    end
    trash-put $log

    set -l result 1
    if test $listening = yes; and test $history_store_stop_requested -eq 0
        # Exported, never written as `env NAME=value`, which would put a key in a process's arguments.
        set -lx AWS_ACCESS_KEY_ID $keys[1]
        set -lx AWS_SECRET_ACCESS_KEY $keys[2]
        # The region attach_lake.sql signs with.
        set -lx AWS_DEFAULT_REGION us-east-1
        set -lx AWS_ENDPOINT_URL_S3 http://127.0.0.1:$s3_port
        set -lx CATALOG_URI http://127.0.0.1:$catalog_port
        env -- $command
        set result $status
    else
        echo $unreachable >&2
    end

    kill $forward_pid 2>/dev/null
    wait $forward_pid 2>/dev/null
    return $result
end
