# Use Apache Airflow 3.4.0 with LocalExecutor for batch jobs

Status: accepted 2026-11-23. Source proposition: P-009 (C-009). Release 2.

## Decision Drivers

- Timetable refresh, summary build, history upkeep and path reconciliation must be idempotent and rerunnable for a past logical date.
- One host of about 8 GB; Airflow is the author's chosen scheduler.

## Considered Options

- **Apache Airflow 3.4.0, LocalExecutor (chosen).**
  - Pros: backfills by date range through the UI or `airflow backfill create --from-date --to-date`; released 2026-11-06.
  - Cons: scheduler, API server and a metadata database to run; LocalExecutor workers are subprocesses of the scheduler and can look like excess scheduler memory; in Airflow 3 a bare cron schedule uses `CronTriggerTimetable`, where `data_interval_start` and `data_interval_end` are equal, so contiguous day windows need `CronDataIntervalTimetable` or `create_cron_data_intervals=True`.
- No other scheduler was researched: it is the author's chosen skeleton.

## Consequences

- Every DAG declares its timetable explicitly, and reads `logical_date` explicitly for manual runs, because a manual run's data interval is not derived from the supplied `logical_date`.
- Unwind trigger: Airflow's memory exceeds its share of the budget with the executor parallelism limited: replace it with a lighter scheduler, or run the jobs as Kubernetes CronJobs.
- Exit cost: DAGs are Python and the jobs are separate scripts, so the scheduler is replaceable; the loss is backfill and run history. Estimated days.

Sources:
- https://airflow.apache.org/docs/apache-airflow/stable/core-concepts/dag-run.html — fetched 2026-11-23 (primary-docs).
- https://airflow.apache.org/docs/apache-airflow/stable/installation/upgrading_to_airflow3.html — fetched 2026-11-23 (primary-docs).
- https://airflow.apache.org/docs/apache-airflow/stable/core-concepts/executor/local.html — fetched 2026-11-23 (primary-docs).
- https://airflow.apache.org/docs/apache-airflow/stable/release_notes.html — fetched 2026-11-23 (primary-docs).
