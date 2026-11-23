# Use PostgreSQL 18.7 as the marts store

Status: accepted 2026-11-23. Source proposition: P-008 (C-008). Release 2.

## Decision Drivers

- The console server reads the marts over JDBC with the time range as a `WHERE` clause.
- A column contract with the console server (`[boundary-spanning]`).
- One operator; the marts are tables dbt rebuilds, not primary data.

## Considered Options

- **PostgreSQL 18.7 (chosen).** Author-chosen.
  - Pros: supported until 2030-11-14; current minor released 2026-11-12; standard JDBC and backup tooling.
  - Cons: 18.7 fixes several index-corruption bugs and says existing incremental backups should not be trusted, so versions below 18.7 must not be used.
- **PostgreSQL 19.0.** Pros: newest, released 2026-11-19. Cons: four days old at this decision.

## Consequences

- The marts database is a StatefulSet with a volume; whether the Airflow metadata database shares the server is a deployment choice not made here.
- Take a fresh full backup after the first 18.7 start.
- Unwind trigger: PostgreSQL 19.1 or later ships and the project wants it: upgrade with `pg_upgrade` or dump and restore.
- Exit cost: the marts are rebuilt from the history, so the store itself holds nothing irreplaceable; moving to another SQL database means rewriting only the JDBC reads. Estimated days.

Sources:
- https://www.postgresql.org/support/versioning/ — fetched 2026-11-23 (primary-docs).
- https://www.postgresql.org/docs/release/18.7/ — fetched 2026-11-23 (primary-docs).
