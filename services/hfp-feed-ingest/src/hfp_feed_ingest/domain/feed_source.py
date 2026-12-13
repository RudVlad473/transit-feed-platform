"""Which of the two brokers a record's message came from."""

from enum import StrEnum


class FeedSourceEnum(StrEnum):
    """Stored in the `feed_source` header of a record: never rename a value."""

    LIVE = "live"
    TEST = "test"
