-- noqa: disable=all
-- The linter's Spark dialect cannot parse IDENTIFIER(:table); Spark 4.1 runs it, one file for both tables.
-- The cutoff is a day boundary in UTC, as the table's partitions are, so whole days go and no row
-- of a kept day is touched.
DELETE FROM IDENTIFIER(:table)
WHERE appended_time < :cutoff
