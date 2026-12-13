"""FeedFlagReader against a real Flipt: the broker the flag names, and no answer without one."""

import pytest

from hfp_feed_ingest.adapters.inbound.feed_flag import FeedFlagReader
from hfp_feed_ingest.domain.feed_source import FeedSourceEnum
from hfp_feed_ingest.tests.conftest import FlagServiceDriver, running_flag_service

pytestmark = [pytest.mark.integration, pytest.mark.enable_socket]


class TestFeedFlagReaderValue:
    @pytest.mark.parametrize(
        ("enabled", "source"),
        [(True, FeedSourceEnum.LIVE), (False, FeedSourceEnum.TEST)],
        ids=["on", "off"],
    )
    def test_fetch_source_answers_the_broker_the_flag_names(
        self, flag_service: FlagServiceDriver, enabled: bool, source: FeedSourceEnum
    ) -> None:
        flag_service.apply_flag(enabled=enabled)
        reader = FeedFlagReader(flag_service.url)

        answer = reader.fetch_source()

        assert answer == source


class TestFeedFlagReaderNoValue:
    def test_fetch_source_answers_none_when_the_flag_is_missing(
        self, flag_service: FlagServiceDriver
    ) -> None:
        flag_service.apply_flag(enabled=True)
        flag_service.remove_flag()
        reader = FeedFlagReader(flag_service.url)

        answer = reader.fetch_source()

        assert answer is None

    def test_fetch_source_answers_none_when_the_flag_service_is_stopped(self, reaper: None) -> None:
        with running_flag_service() as stopping_service:
            stopping_service.apply_flag(enabled=True)
            reader = FeedFlagReader(stopping_service.url)
            stopping_service.stop()

            answer = reader.fetch_source()

        assert answer is None
