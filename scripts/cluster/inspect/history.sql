-- noqa: disable=all
-- DuckDB's dialect: sqlfluff here is set to Spark's and cannot parse it.
-- Attaches the history store's tables as `lake`, for `duckdb -init` under the `store` subcommand
-- (lifecycle/store.fish), run from the repository root. A session cannot write to the lake: DuckDB
-- attaches an s3:// path read-only by itself. The attach is the history reader's file, so there is one.

-- Prod's store has little memory headroom. On nonprod a session may raise this.
SET threads = 2;
-- Of this machine.
SET memory_limit = '2GB';

SET VARIABLE key_id = getenv('AWS_ACCESS_KEY_ID');
SET VARIABLE secret = getenv('AWS_SECRET_ACCESS_KEY');
SET VARIABLE s3_host = replace(getenv('AWS_ENDPOINT_URL_S3'), 'http://', '');
SET VARIABLE s3_use_ssl = false;
SET VARIABLE catalog_uri = getenv('CATALOG_URI');

-- CREATE SECRET prints a one-row table, which would land in front of a query's output. Errors still show.
.output /dev/null
.read services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/attach_lake.sql
.output
