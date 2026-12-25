from enum import StrEnum


class LogEvent(StrEnum):
    PROCESSOR_STARTED = "processor_started"
    QUERY_STARTED = "query_started"
    QUERY_PROGRESS = "query_progress"
    QUERY_TERMINATED = "query_terminated"
    ARCHIVE_QUERY_FAILED = "archive_query_failed"
    TOPIC_RECREATED = "topic_recreated"
    TOPIC_ID_CHECK_FAILED = "topic_id_check_failed"
    OFFSETS_LOST = "offsets_lost"
    UPKEEP_STEP = "upkeep_step"
    PROCESSOR_STOPPING = "processor_stopping"
    HISTORY_READER_STARTED = "history_reader_started"
    HISTORY_MOMENT_READ = "history_moment_read"
    HISTORY_MOMENT_REFUSED = "history_moment_refused"
    HISTORY_SCANNED = "history_scanned"
    HISTORY_REFRESH_FAILED = "history_refresh_failed"
