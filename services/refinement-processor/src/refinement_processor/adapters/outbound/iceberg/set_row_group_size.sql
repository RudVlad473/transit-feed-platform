-- noqa: disable=all
-- 4194304 bytes is 4 MiB: a moment's read window then takes few bytes of the day sorted by
-- compact_day.sql (docs/spikes/C-046-history-read-path.md, "What changes").
-- A step of the upkeep and not part of create_history_tables.sql: the history tables already
-- exist, and a table that exists is left as it is there.
ALTER TABLE IDENTIFIER(:table) SET TBLPROPERTIES ('write.parquet.row-group-size-bytes' = '4194304')
