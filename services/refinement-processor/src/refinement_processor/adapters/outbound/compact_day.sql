-- noqa: disable=all
-- Only the run date's partition: a closed day, so nothing is appended to it while it is rewritten.
-- The where text is built here from the day's two bounds, in the session's zone (UTC). A day with
-- two files or more is rewritten, not the default five, so a quiet day also ends as one file.
-- 134217728 bytes is 128 MiB, the target of RESEARCH Pattern 4; SPIKE-05's day of 3.2 GB came out as
-- 25 files, about that size.
CALL lake.system.rewrite_data_files(
    table => :table,
    where => concat(
        'appended_time >= TIMESTAMP ''', date_format(:day_start, 'yyyy-MM-dd HH:mm:ss'), '''',
        ' AND appended_time < TIMESTAMP ''', date_format(:day_end, 'yyyy-MM-dd HH:mm:ss'), ''''
    ),
    options => map('target-file-size-bytes', '134217728', 'min-input-files', '2')
)
