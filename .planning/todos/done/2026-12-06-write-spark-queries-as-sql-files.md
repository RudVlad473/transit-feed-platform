---
created: 2026-12-06T00:00:00.000Z
title: Write Spark queries as .sql files instead of the DataFrame API
area: refinement-processor
resolves_phase: 4.2
severity: maintainability
files:
  - services/refinement-processor/src/refinement_processor/adapters/confluent_avro.py
  - services/refinement-processor/src/refinement_processor/application/clean_live_positions.py
  - sgconfig.yml
  - scripts/checks/ast-grep
  - pyproject.toml
  - mise.toml
  - docs/engineering-practices/CONSTITUTION.md
  - .planning/phases/03-refinement-processor-live-path/03-CONTEXT.md
---

## Problem

The user (2026-12-06): "let's make it so we write plain sql instead of doing it through dataframe api,
i feel like it makes more sense since the files are going to be more lintable and readable … plus it'd
be a nice separation of concerns". Decided the same day: option 1, do it right after phase 3, so phase 3
closes on the job SPIKE-06 and plan 03-09 measured, and phase 5 (the Iceberg history writer and its
queries) is planned against SQL.

This reverses half of the user's 2026-12-05 rule ("Python files never hold SQL as a string; use the
DataFrame API"), which plan 03-05 enforced with ast-grep rules (`sgconfig.yml`, `scripts/checks/ast-grep`)
and ruff `TID251` bans on `pyspark.sql.functions.expr` and `call_function` (root `pyproject.toml`). The
half that stays: no SQL inside a Python string.

## Solution

1. Set-based reshaping moves to `.sql` files beside the module that runs them: today about 40 DataFrame
   calls, mostly `adapters/confluent_avro.py` (the 5-byte header strip, `from_avro`, the column
   selection, `to_avro`, the frame). Spark 4.0 has `from_avro` and `to_avro` as SQL functions, and
   `spark.sql()` takes named parameters (`:name`) and DataFrames (`{df}`) (Spark docs via Context7,
   2026-12-06), so no value is formatted into query text.
2. The per-vehicle cleaning stays Python: `transformWithState` with the pure `decide()` rules has no SQL
   form. SQL holds the data's shape; Python holds the state and the rules.
3. One loader reads a `.sql` file and calls `spark.sql(text, args=..., **frames)`; the ast-grep rules
   change from "no SQL, no `spark.sql`" to "no SQL text in Python, and `spark.sql` only through that
   loader". Keep the ruff ban on `functions.expr`.
4. sqlfluff with the Spark dialect lints the `.sql` files: a new tool, so the user approves it first, and
   a trial over one bad and one good file (including the `{df}` and `:name` placeholders, unverified)
   comes before it joins the gate. Pin it (Constitution Section 4).
5. Rerun the processor's integration tests and the memory reading against the 1.5 GB bar (03-09 read
   1,449,684,992 bytes peak, about 3% margin).
6. `rushmore update`: Constitution Section 3 (the SQL rule and the sqlfluff Command) and the
   `sgconfig.yml` header; amend the "no SQL in strings" line of `03-CONTEXT.md` or note the reversal.

Scheduled 2026-12-10: Phase 4.2 success criterion 3, before the archive query is written (was Phase 5 criterion 6).

## Resolution (plans 04.2-12, 13 and 14, 2026-12-11)

The decode and encode queries are `.sql` files run through `adapters/sql_query.py` (plans 12 and 13), and sqlfluff
lints every `.sql` file in the gate step `sql-files` (plan 14). The memory reading of step 5 was dropped by the
user (D-11). Closed by plan 04.2-34.
