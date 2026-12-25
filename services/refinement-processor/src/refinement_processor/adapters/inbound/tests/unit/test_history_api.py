import pytest
from fastapi.testclient import TestClient

from refinement_processor.adapters.inbound.history_api import create_history_api
from refinement_processor.domain.past_moment import (
    EndedHalt,
    PastMoment,
    RunningHalt,
    TrailPoint,
    VehicleTrail,
)

# The test client runs the app on an event loop, which needs a socket pair of its own that
# --disable-socket refuses. This mark lets sockets be made while a connection stays limited to
# loopback.
pytestmark = pytest.mark.allow_hosts(["127.0.0.1"])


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


@pytest.fixture
def client() -> TestClient:
    return TestClient(create_history_api(read_two_point_moment))


@pytest.mark.parametrize("at", ["-1", "x"])
def test_the_route_refuses_a_moment_that_is_no_millisecond_count(
    client: TestClient, at: str
) -> None:
    response = client.get("/api/v1/history-moments", params={"at": at})

    assert response.status_code == 422


def test_the_route_answers_a_moment_in_the_contract_s_shape(client: TestClient) -> None:
    response = client.get("/api/v1/history-moments", params={"at": "1798000004000"})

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
