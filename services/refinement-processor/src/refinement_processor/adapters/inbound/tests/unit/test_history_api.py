from concurrent.futures import ThreadPoolExecutor
from threading import Event, Semaphore

import pytest
from fastapi.testclient import TestClient

from refinement_processor.adapters.inbound.history_api import create_history_api
from refinement_processor.application.ports.inbound import (
    ReadHistoryGapsPort,
    ReadHistoryMomentPort,
)
from refinement_processor.domain.past_moment import (
    EndedHalt,
    PastMoment,
    RunningHalt,
    TrailPoint,
    VehicleTrail,
)
from refinement_processor.domain.recording_gaps import HistoryGaps, RecordingGap

# The test client runs the app on an event loop, which needs a socket pair of its own that
# --disable-socket refuses. This mark lets sockets be made while a connection stays limited to
# loopback.
pytestmark = pytest.mark.allow_hosts(["127.0.0.1"])

# The history these cases read starts and ends at these two moments, with one gap between.
HISTORY_START_MS = 1_797_999_000_000
RECORDED_UNTIL_MS = 1_798_000_010_000


def read_two_point_moment(at_ms: int) -> PastMoment:
    """The use case's port, answering the same Vehicle for every moment."""
    points = (
        TrailPoint(1_798_000_000_000, 60.17, 24.94),
        TrailPoint(1_798_000_003_000, 60.1702, 24.94),
    )
    return PastMoment(
        at_ms,
        (VehicleTrail("0055", "01216", "bus", 1_798_000_003_200, points),),
        halts=(RunningHalt("0055", "01216", "bus", 1_798_000_003_000, 60.1702, 24.94),),
        ended_halts=(
            EndedHalt("0055", "01216", "tram", 1_798_000_000_000, 1_798_000_001_500, 60.17, 24.95),
        ),
    )


def read_one_gap_history() -> HistoryGaps:
    return HistoryGaps(
        HISTORY_START_MS,
        RECORDED_UNTIL_MS,
        (RecordingGap(1_797_999_100_000, 1_797_999_200_500),),
    )


def read_empty_history() -> HistoryGaps:
    return HistoryGaps(None, None)


class HeldMomentReader:
    """A read port that holds each read until the case releases it."""

    def __init__(self) -> None:
        self.entered = Event()
        self.release = Event()

    def __call__(self, at_ms: int) -> PastMoment:
        self.entered.set()
        # Ends by itself, so a bound that makes the second request wait fails the case and does
        # not hang it.
        self.release.wait(timeout=5)
        return read_two_point_moment(at_ms)


class HeldGapsReader:
    """A read port that holds each read until the case releases it."""

    def __init__(self) -> None:
        self.entered = Semaphore(0)
        self.release = Event()

    def __call__(self) -> HistoryGaps:
        self.entered.release()
        # Ends by itself, as HeldMomentReader's does.
        self.release.wait(timeout=5)
        return read_one_gap_history()


class FailingGapsReader:
    """A read port whose first `failures` reads fail."""

    def __init__(self, failures: int) -> None:
        self._left = failures

    def __call__(self) -> HistoryGaps:
        if self._left:
            self._left -= 1
            raise OSError("the store did not answer")
        return read_one_gap_history()


class FailingOnceMomentReader:
    def __init__(self) -> None:
        self._failed = False

    def __call__(self, at_ms: int) -> PastMoment:
        if not self._failed:
            self._failed = True
            raise OSError("the store did not answer")
        return read_two_point_moment(at_ms)


def client_of(
    read_moment: ReadHistoryMomentPort = read_two_point_moment,
    read_gaps: ReadHistoryGapsPort = read_one_gap_history,
) -> TestClient:
    api = create_history_api(read_moment, read_gaps, concurrency=1, retry_after_seconds=7)
    return TestClient(api)


MOMENTS = "/api/v1/snapshots:lookup"
# A moment inside the history of read_one_gap_history.
INSIDE = {"at": "1798000004000"}


class TestMomentRoute:
    # 253370764800000 is 9999-01-01 in milliseconds, the last moment the route takes.
    @pytest.mark.parametrize("at", ["-1", "x", "253370764800001"])
    def test_the_route_refuses_a_moment_that_is_no_millisecond_count(self, at: str) -> None:
        response = client_of().get(MOMENTS, params={"at": at})

        assert response.status_code == 422

    def test_the_route_answers_a_moment_in_the_contract_s_shape(self) -> None:
        response = client_of().get(MOMENTS, params=INSIDE)

        assert response.status_code == 200
        assert response.json() == {
            "at": "2026-12-23T04:26:44Z",
            "vehicles": [
                {
                    "operator_id": "0055",
                    "vehicle_number": "01216",
                    "mode": "bus",
                    "ingest_time_ms": 1798000003200,
                    "points": [[1798000000000, 60.17, 24.94], [1798000003000, 60.1702, 24.94]],
                }
            ],
            "halts": [
                {
                    "operator_id": "0055",
                    "vehicle_number": "01216",
                    "mode": "bus",
                    "event_time": "2026-12-23T04:26:43Z",
                    "latitude": 60.1702,
                    "longitude": 24.94,
                }
            ],
            "ended_halts": [
                {
                    "operator_id": "0055",
                    "vehicle_number": "01216",
                    "mode": "tram",
                    "event_time": "2026-12-23T04:26:40Z",
                    "end_time": "2026-12-23T04:26:41.500000Z",
                    "latitude": 60.17,
                    "longitude": 24.95,
                }
            ],
        }


class TestMomentRouteBounds:
    @pytest.mark.parametrize(
        "at", ["1797998999999", "0"], ids=["just before the start", "the least the route takes"]
    )
    def test_a_moment_before_the_history_s_start_answers_404(self, at: str) -> None:
        response = client_of().get(MOMENTS, params={"at": at})

        assert response.status_code == 404

    @pytest.mark.parametrize(
        "at",
        ["1798000010001", "253370764800000"],
        ids=["just after the newest", "the most the route takes"],
    )
    def test_a_moment_after_the_newest_recorded_one_answers_503_with_retry_after(
        self, at: str
    ) -> None:
        response = client_of().get(MOMENTS, params={"at": at})

        assert response.status_code == 503
        assert response.headers["Retry-After"] == "7"

    @pytest.mark.parametrize(
        "at", ["1797999000000", "1798000010000"], ids=["the start", "the newest"]
    )
    def test_a_moment_at_either_bound_is_answered(self, at: str) -> None:
        response = client_of().get(MOMENTS, params={"at": at})

        assert response.status_code == 200

    def test_a_moment_when_nothing_is_recorded_answers_503_with_retry_after(self) -> None:
        response = client_of(read_gaps=read_empty_history).get(MOMENTS, params=INSIDE)

        assert response.status_code == 503
        assert response.headers["Retry-After"] == "7"


class TestMomentRouteConcurrency:
    def test_a_request_while_one_is_being_answered_is_refused_at_once(self) -> None:
        reader = HeldMomentReader()
        client = client_of(reader)

        with ThreadPoolExecutor(max_workers=1) as pool:
            first = pool.submit(client.get, MOMENTS, params=INSIDE)
            assert reader.entered.wait(timeout=5)
            second = client.get(MOMENTS, params=INSIDE)
            reader.release.set()

        assert second.status_code == 503
        assert second.headers["Retry-After"] == "7"
        assert first.result().status_code == 200

    def test_a_read_that_failed_gives_its_place_back(self) -> None:
        client = client_of(FailingOnceMomentReader())
        with pytest.raises(OSError, match="did not answer"):
            client.get(MOMENTS, params=INSIDE)

        response = client.get(MOMENTS, params=INSIDE)

        assert response.status_code == 200


class TestGapsRoute:
    def test_the_route_answers_the_history_s_bounds_and_gaps_in_the_contract_s_shape(
        self,
    ) -> None:
        response = client_of().get("/api/v1/recordingHistory")

        assert response.status_code == 200
        assert response.json() == {
            "history_start": "2026-12-23T04:10:00Z",
            "recorded_until": "2026-12-23T04:26:50Z",
            "gaps": [
                {
                    "start_time": "2026-12-23T04:11:40Z",
                    "end_time": "2026-12-23T04:13:20.500000Z",
                }
            ],
        }

    def test_the_route_answers_nulls_when_nothing_is_recorded(self) -> None:
        response = client_of(read_gaps=read_empty_history).get("/api/v1/recordingHistory")

        assert response.status_code == 200
        assert response.json() == {"history_start": None, "recorded_until": None, "gaps": []}


class TestGapsRouteConcurrency:
    def test_a_fifth_request_while_four_are_being_answered_is_refused_at_once(self) -> None:
        reader = HeldGapsReader()
        client = client_of(read_gaps=reader)

        with ThreadPoolExecutor(max_workers=4) as pool:
            held = [pool.submit(client.get, "/api/v1/recordingHistory") for _ in range(4)]
            assert all(reader.entered.acquire(timeout=5) for _ in range(4))
            fifth = client.get("/api/v1/recordingHistory")
            reader.release.set()

        assert fifth.status_code == 503
        assert fifth.headers["Retry-After"] == "7"
        assert [each.result().status_code for each in held] == [200, 200, 200, 200]

    def test_reads_that_failed_give_their_places_back(self) -> None:
        client = client_of(read_gaps=FailingGapsReader(failures=4))
        for _ in range(4):
            with pytest.raises(OSError, match="did not answer"):
                client.get("/api/v1/recordingHistory")

        response = client.get("/api/v1/recordingHistory")

        assert response.status_code == 200
