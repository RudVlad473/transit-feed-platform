-- noqa: disable=all
-- Without prefix_listing the procedure fails with `No FileSystem for scheme "s3"` (RESEARCH Pattern 4).
CALL lake.system.remove_orphan_files(table => :table, prefix_listing => true)
