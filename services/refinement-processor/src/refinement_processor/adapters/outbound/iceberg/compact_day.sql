-- noqa: disable=all
-- Only the run date's partition: a closed day, so nothing is appended to it while it is rewritten.
-- The where text is built here from the day's two bounds, in the session's zone (UTC). A day with
-- two files or more is rewritten, not the default five, so a quiet day also ends as one file.
-- 134217728 bytes is 128 MiB, the target of RESEARCH Pattern 4; SPIKE-05's day of 3.2 GB came out as
-- 25 files, about that size.
-- The day is sorted by ingest_time, so a read of a few minutes skips the rest of it. No file-group
-- size is named: the default of 100 GB keeps the day one group, and groups of 128 MiB came out with
-- time ranges that overlapped (docs/spikes/C-046-history-read-path.md, "Rework").
-- A day compacted before has files at the target size, so a rerun does not select them and does not
-- sort them.
CALL lake.system.rewrite_data_files(
    table => :table,
    strategy => 'sort',
    sort_order => 'ingest_time ASC NULLS LAST',
    where => concat(
        'appended_time >= TIMESTAMP ''', date_format(:day_start, 'yyyy-MM-dd HH:mm:ss'), '''',
        ' AND appended_time < TIMESTAMP ''', date_format(:day_end, 'yyyy-MM-dd HH:mm:ss'), ''''
    ),
    options => map('target-file-size-bytes', '134217728', 'min-input-files', '2')
)
