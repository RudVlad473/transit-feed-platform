"""The history reader's HTTP API: one past moment, in the shape of
contracts/history-moment.schema.json.

Only console-server reaches it (deploy/base/refinement-processor/networkpolicy-history-reader.yaml).
"""

from datetime import UTC, datetime, timedelta
from functools import partial
from time import monotonic
from typing import Annotated

from fastapi import FastAPI, Query
from pydantic import BaseModel

from refinement_processor.application.ports.inbound import (
    ReadHistoryGapsPort,
    ReadHistoryMomentPort,
)
from refinement_processor.log import LogEvent
from service_observability.log_line import log_event

EPOCH = datetime(1970, 1, 1, tzinfo=UTC)
# The year 9999 begins here: a later moment plus its window is no date Python or DuckDB holds.
MAX_AT_MS = 253_370_764_800_000


class VehicleResponse(BaseModel):
    operator_id: str
    vehicle_number: str
    mode: str
    ingest_time_ms: int
    points: list[tuple[int, float, float]]


class HaltResponse(BaseModel):
    operator_id: str
    vehicle_number: str
    mode: str
    event_time: datetime
    latitude: float
    longitude: float


class EndedHaltResponse(HaltResponse):
    end_time: datetime


class HistoryMomentResponse(BaseModel):
    at: datetime
    vehicles: list[VehicleResponse]
    halts: list[HaltResponse]
    ended_halts: list[EndedHaltResponse]


def _instant(time_ms: int) -> datetime:
    return EPOCH + timedelta(milliseconds=time_ms)


def answer_history_moment(
    read_moment: ReadHistoryMomentPort, at: Annotated[int, Query(ge=0, le=MAX_AT_MS)]
) -> HistoryMomentResponse:
    started = monotonic()
    moment = read_moment(at)
    log_event(
        LogEvent.HISTORY_MOMENT_READ,
        at=str(at),
        vehicles=str(len(moment.vehicles)),
        seconds=f"{monotonic() - started:.1f}",
    )
    return HistoryMomentResponse(
        at=_instant(moment.at_ms),
        vehicles=[
            VehicleResponse(
                operator_id=vehicle.operator_id,
                vehicle_number=vehicle.vehicle_number,
                mode=vehicle.mode,
                ingest_time_ms=vehicle.ingest_time_ms,
                points=list(vehicle.points),
            )
            for vehicle in moment.vehicles
        ],
        halts=[
            HaltResponse(
                operator_id=halt.operator_id,
                vehicle_number=halt.vehicle_number,
                mode=halt.mode,
                event_time=_instant(halt.arrival_ms),
                latitude=halt.latitude,
                longitude=halt.longitude,
            )
            for halt in moment.halts
        ],
        ended_halts=[
            EndedHaltResponse(
                operator_id=halt.operator_id,
                vehicle_number=halt.vehicle_number,
                mode=halt.mode,
                event_time=_instant(halt.arrival_ms),
                end_time=_instant(halt.departure_ms),
                latitude=halt.latitude,
                longitude=halt.longitude,
            )
            for halt in moment.ended_halts
        ],
    )


def create_history_api(
    read_moment: ReadHistoryMomentPort,
    read_gaps: ReadHistoryGapsPort,
    *,
    concurrency: int,
    retry_after_seconds: int,
) -> FastAPI:
    api = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    api.add_api_route(
        "/api/v1/history-moments",
        partial(answer_history_moment, read_moment),
        response_model=HistoryMomentResponse,
        methods=["GET"],
    )
    return api
