"""The flag `live-feed`, which names the broker the service reads, from the flag service."""

from openfeature import api
from openfeature.contrib.provider.ofrep import OFREPProvider

from hfp_feed_ingest.domain.feed_source import FeedSourceEnum

FLAG_KEY = "live-feed"
# A client of this domain keeps the provider off OpenFeature's process-wide default.
_DOMAIN = "hfp-feed-ingest"
_TIMEOUT_SECONDS = 1.0


class FeedFlagReader:
    def __init__(self, flag_service_url: str) -> None:
        # `set_provider` readies the provider on a thread of its own, and openfeature-sdk 0.11.0
        # answers an error to a read made before that.
        api.set_provider_and_wait(
            OFREPProvider(flag_service_url, timeout=_TIMEOUT_SECONDS), _DOMAIN
        )
        self._client = api.get_client(_DOMAIN)

    def fetch_source(self) -> FeedSourceEnum | None:
        """None when the flag service gives no value for the flag: the caller keeps its source."""
        # An unreachable service or a missing flag answers the default with an error code.
        details = self._client.get_boolean_details(FLAG_KEY, False)
        if details.error_code is not None:
            return None
        return FeedSourceEnum.LIVE if details.value else FeedSourceEnum.TEST
