"""X-09 checks 1 and 2 over the service's FastAPI routes; its other checks are a reviewer's."""

import re

from refinement_processor.adapters.inbound.history_api import create_history_api
from refinement_processor.domain.past_moment import PastMoment
from refinement_processor.domain.recording_gaps import HistoryGaps

# camelCase segments or path parameters, the last with a custom method's ":verb" or without.
CAMEL_CASE_PATH = re.compile(r"(/([a-z][a-zA-Z0-9]*|\{[a-zA-Z_]+\}))+(:[a-z][a-zA-Z0-9]*)?")


def unread_moment(at_ms: int) -> PastMoment:
    raise AssertionError(at_ms)


def unread_gaps() -> HistoryGaps:
    raise AssertionError


def route_paths() -> list[str]:
    api = create_history_api(unread_moment, unread_gaps, concurrency=1, retry_after_seconds=1)
    paths = list[str](api.openapi()["paths"])
    assert paths, "no route found, so nothing was checked"
    return paths


def test_every_route_starts_under_api_v1() -> None:
    assert [path for path in route_paths() if not path.startswith("/api/v1/")] == []


def test_every_route_segment_is_camel_case() -> None:
    assert [path for path in route_paths() if not CAMEL_CASE_PATH.fullmatch(path)] == []
