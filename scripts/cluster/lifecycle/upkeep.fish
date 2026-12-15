# `cluster.fish run-upkeep <YYYY-MM-DD>`. Source this file after state.fish and tunnel.fish; it is not
# run.
#
# Runs the history upkeep once on nonprod for a past date: reads the CronJob history-upkeep, turns its
# job template into a Job with `--date <date>` added to the container's command (`kubectl create job
# --from=cronjob` cannot change arguments), applies it, waits for it and prints the Job's log. The
# date is the day the upkeep is run for, and the cutoff is computed from it (refinement_processor.upkeep),
# so a second run for the same date leaves the same rows.
#
# Refuses, with status 2 and nothing created, a date that is not a real YYYY-MM-DD or is not before
# today in UTC: the upkeep keeps whole days, and a day still being written is not one. Holds the cluster
# lock as `run` does, so a deploy never changes the cluster under the Job; a second run, or a deploy, is
# refused meanwhile. The Job is left in the cluster for 7 days (ttlSecondsAfterFinished), named
# history-upkeep-rerun-<date>-<epoch seconds>. The status is 0 when the Job completed, 1 when it
# failed, when the wait ran out (1800 s, the Job is left running) or when the setup failed. The Job's log
# is the output; the script's own messages go to stderr.
#
# Tried against the cluster: the same past day three times, a second run while one was running (refused,
# the lock), `2026-13-01`, `2026-02-30`, `tomorrow`, today and tomorrow's date (refused, status 2). Not
# tried: INT or TERM during the wait (the Job keeps running), a Job that fails, a CronJob that is missing,
# a day with more than a few rows (nonprod held none before today).

set -g cluster_upkeep_wait_limit 1800
set -g cluster_upkeep_job_ttl 604800

# Status 2 and a refusal on stderr unless the date is a real day before today in UTC.
function check_upkeep_date --argument-names day
    set -l remedy "give a day before today in UTC, as YYYY-MM-DD: mise run nonprod:run-upkeep 2026-12-14"
    # `date -d` accepts words and loose forms, and rolls a day over: the same text coming back is the check.
    # A substitution quoted: `date -d` prints nothing for 2026-13-01, and an empty one would drop the operand.
    if not string match -qr '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' -- $day; or test "$(date -u -d $day +%F 2>/dev/null)" != $day
        echo "refused: '$day' is not a date written as YYYY-MM-DD" >&2
        echo $remedy >&2
        return 2
    end
    set -l today (date -u +%F)
    if test (string replace -a - '' $day) -ge (string replace -a - '' $today)
        echo "refused: $day is not before today ($today, UTC), and the upkeep keeps whole days" >&2
        echo $remedy >&2
        return 2
    end
end

# The Job for one run: the CronJob's pod template, `--date` appended, named for the date and the second.
# Usage: upkeep_job_manifest <date> <job name>
function upkeep_job_manifest --argument-names day job
    set -lx UPKEEP_DATE $day
    set -lx UPKEEP_JOB $job
    set -lx UPKEEP_NAMESPACE $cluster_namespace
    set -lx UPKEEP_TTL $cluster_upkeep_job_ttl
    kubectl --context $cluster_context -n $cluster_namespace get cronjob history-upkeep -o yaml | yq '
        {
          "apiVersion": "batch/v1",
          "kind": "Job",
          "metadata": {
            "name": strenv(UPKEEP_JOB),
            "namespace": strenv(UPKEEP_NAMESPACE),
            "labels": {"app.kubernetes.io/name": "history-upkeep"}
          },
          "spec": .spec.jobTemplate.spec
        }
        | .spec.ttlSecondsAfterFinished = env(UPKEEP_TTL)
        | (.spec.template.spec.containers[] | select(.name == "history-upkeep") | .command) += ["--date", strenv(UPKEEP_DATE)]'
end

# Wait until the Job completes or fails. Prints `complete` or `failed`; returns 1 when the limit runs out.
function wait_for_upkeep_job --argument-names job
    set -l deadline (math (date +%s) + $cluster_upkeep_wait_limit)
    while test (date +%s) -lt $deadline
        set -l conditions (kubectl --context $cluster_context -n $cluster_namespace get job $job -o yaml | yq '.status.conditions[] | select(.status == "True") | .type')
        if contains -- Complete $conditions
            echo complete
            return 0
        end
        if contains -- Failed $conditions
            echo failed
            return 0
        end
        sleep 5
    end
    return 1
end

function cluster_run_upkeep
    test (count $argv) -eq 1; or usage_error "cluster.fish run-upkeep <YYYY-MM-DD>"
    set -l day $argv[1]
    check_upkeep_date $day; or exit $status

    # fish cannot hold a lock itself, so the run restarts under flock.
    if not set -q HSL_RUN_HOLDS_CLUSTER_LOCK
        set -lx HSL_RUN_HOLDS_CLUSTER_LOCK 1
        run_holding_cluster_lock $cluster_cli run-upkeep $day
        exit $status
    end
    set -e HSL_RUN_HOLDS_CLUSTER_LOCK

    tunnel_open >&2; or exit 1

    set -l job history-upkeep-rerun-$day-(date +%s)
    set -l manifest (upkeep_job_manifest $day $job | string collect)
    or begin
        echo "could not read the CronJob history-upkeep; deploy it with: mise run nonprod:deploy" >&2
        exit 1
    end
    printf '%s\n' $manifest | kubectl --context $cluster_context apply -f - >&2; or exit 1
    echo "      job $job started for $day, waiting up to $cluster_upkeep_wait_limit s" >&2

    set -l outcome (wait_for_upkeep_job $job)
    or begin
        echo "job $job did not finish in $cluster_upkeep_wait_limit s and is left running: kubectl --context $cluster_context -n $cluster_namespace logs -l batch.kubernetes.io/job-name=$job" >&2
        exit 1
    end
    kubectl --context $cluster_context -n $cluster_namespace logs -l batch.kubernetes.io/job-name=$job --tail=-1
    echo "      job $job $outcome" >&2
    test "$outcome" = complete
end
