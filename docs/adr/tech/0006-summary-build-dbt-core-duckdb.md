# Use dbt Core 1.x with dbt-duckdb 1.11.1 to build the summary tables

Status: accepted 2026-11-23. Source proposition: P-007 (C-007). Release 2.

## Decision Drivers

- The marts need identical rows on rerun and must read Iceberg and the object store through DuckDB extensions and write to PostgreSQL.
- dbt is the author's choice; the DuckDB seams are untested (spike C-021).

## Considered Options

- **dbt Core 1.x with `dbt-duckdb` 1.11.1 (chosen).**
  - Pros: extensions load without special driver handling; the adapter's README lists `type: postgres` among attachable databases; Apache 2.0; 1.11.1 released 2026-10-26.
  - Cons: Core 1.x is on a wind-down track (1.13 is the final minor), though supported for several years.
- **dbt v2 (dbt OSS or the full dbt distribution) with the built-in DuckDB adapter.**
  - Pros: current direction of the project; dbt OSS is Apache 2.0, GA on 2026-09-14.
  - Cons: dbt's own docs say the bundled DuckDB driver does not support loading extensions unless a separate driver is installed; adapter feature-parity gaps are tracked open.

## Consequences

- dbt Core and `dbt-duckdb` are pinned exactly; the project's dbt version moves only with the pin.
- Unwind trigger: dbt v2's DuckDB adapter closes the extension-loading and parity gaps it tracks, or Core 1.x reaches its announced end of life: migrate to dbt v2.
- Exit cost: the models are SQL and Jinja; DuckDB's own blog documents moving to dbt v2. Estimated days.

Sources:
- https://www.duckdb.org/2026/09/22/dbt-fusion — fetched 2026-11-23 (independent).
- https://docs.getdbt.com/docs/local/connect-data-platform/duckdb-setup — fetched 2026-11-23 (primary-docs).
- https://www.getdbt.com/licenses-faq — fetched 2026-11-23 (vendor, licence statement).
- https://github.com/duckdb/dbt-duckdb/ — fetched 2026-11-23 (primary-docs).
- https://pypi.org/project/dbt-duckdb/ — fetched 2026-11-23 (primary-docs).
