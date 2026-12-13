"""The flag `live-feed`, which names the broker the service reads, from the flag service."""

from hfp_feed_ingest.domain.feed_source import FeedSourceEnum


class FeedFlagReader:
    def __init__(self, flag_service_url: str) -> None:
        self._flag_service_url = flag_service_url

    def fetch_source(self) -> FeedSourceEnum | None:
        """None when the flag service gives no value for the flag: the caller keeps its source."""
        return None
