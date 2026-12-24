-- noqa: disable=all
-- DuckDB's dialect: sqlfluff here is set to Spark's and cannot parse it.
-- The reader's one attach. Every value that is configuration or a key arrives in a variable the
-- caller sets with a bound parameter, so no key stands in this file or in a query's text.
LOAD httpfs;
LOAD avro;
LOAD iceberg;
SET TimeZone = 'UTC';
SET enable_progress_bar = false;
CREATE SECRET store (
    TYPE s3,
    KEY_ID getvariable('key_id'),
    SECRET getvariable('secret'),
    ENDPOINT getvariable('s3_host'),
    URL_STYLE 'path',
    USE_SSL getvariable('s3_use_ssl'),
    REGION 'us-east-1'
);
-- The catalog vends no credentials, and signing its requests with SigV4 fails against SeaweedFS
-- (06-RESEARCH.md, Pitfall 4), so it takes the two keys as client credentials.
-- ATTACH takes its path as a literal only. It is Settings.history_warehouse's default, which no
-- environment overrides: one that did would have to change this line too.
-- The token URL is ATTACH's own default, written out: left out, the extension never renews the
-- token, and the reader fails once the store's 3600 s are over.
ATTACH 's3://history' AS lake (
    TYPE iceberg,
    ENDPOINT getvariable('catalog_uri'),
    OAUTH2_SERVER_URI getvariable('catalog_uri') || '/v1/oauth/tokens',
    CLIENT_ID getvariable('key_id'),
    CLIENT_SECRET getvariable('secret'),
    ACCESS_DELEGATION_MODE 'none'
);
