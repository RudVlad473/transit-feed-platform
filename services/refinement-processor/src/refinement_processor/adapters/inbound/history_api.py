"""The history reader's HTTP API, answering contracts/{snapshot,recording-history}.schema.json.

Only console-server reaches it (deploy/base/refinement-processor/networkpolicy-history-reader.yaml).
A moment it cannot answer is refused and never answered empty, which would read as no vehicles.
"""

from datetime import UTC, datetime, timedelta
from enum import StrEnum
from functools import partial
from threading import BoundedSemaphore
from time import monotonic
from typing import Annotated

from fastapi import FastAPI, HTTPException, Query
from pydantic import BaseModel

from refinement_processor.application.ports.inbound import (
    ReadHistoryGapsPort,
    ReadHistoryMomentPort,
)
from refinement_processor.domain.recording_gaps import HistoryGaps
from refinement_processor.log import LogEvent
from service_observability.log_line import log_event

EPOCH = datetime(1970, 1, 1, tzinfo=UTC)
# The year 9999 begins here: a later moment plus its window is no date Python or DuckDB holds.
MAX_AT_MS = 253_370_764_800_000
# Answering the gaps sorts every bucket, so a burst of requests would queue ahead of the moments.
GAPS_PLACES = 4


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


class GapResponse(BaseModel):
    start_time: datetime
    end_time: datetime


class HistoryGapsResponse(BaseModel):
    history_start: datetime | None
    recorded_until: datetime | None
    gaps: list[GapResponse]


class MomentRefusalEnum(StrEnum):
    BEFORE_HISTORY = "before_history"
    NOT_YET_RECORDED = "not_yet_recorded"
    BUSY = "busy"


def _instant(time_ms: int) -> datetime:
    return EPOCH + timedelta(milliseconds=time_ms)


def _refusal(at: int, refusal: MomentRefusalEnum, retry_after_seconds: int) -> HTTPException:
    """The answer that refuses the moment, logged; only a 503 is worth asking again."""
    log_event(LogEvent.HISTORY_MOMENT_REFUSED, at=str(at), reason=refusal)
    if refusal is MomentRefusalEnum.BEFORE_HISTORY:
        return HTTPException(404)
    return HTTPException(503, headers={"Retry-After": str(retry_after_seconds)})


def answer_history_moment(
    read_moment: ReadHistoryMomentPort,
    read_gaps: ReadHistoryGapsPort,
    places: BoundedSemaphore,
    retry_after_seconds: int,
    at: Annotated[int, Query(ge=0, le=MAX_AT_MS)],
) -> HistoryMomentResponse:
    # Never waits: a request with no place is refused at once, so none queues. The bounds are read
    # inside the place too, so a refused request costs next to nothing.
    if not places.acquire(blocking=False):
        raise _refusal(at, MomentRefusalEnum.BUSY, retry_after_seconds)
    try:
        history = read_gaps()
        if history.history_start_ms is not None and at < history.history_start_ms:
            raise _refusal(at, MomentRefusalEnum.BEFORE_HISTORY, retry_after_seconds)
        if history.recorded_until_ms is None or at > history.recorded_until_ms:
            raise _refusal(at, MomentRefusalEnum.NOT_YET_RECORDED, retry_after_seconds)
        return _moment_response(read_moment, at)
    finally:
        places.release()


def answer_history_gaps(
    read_gaps: ReadHistoryGapsPort, places: BoundedSemaphore, retry_after_seconds: int
) -> HistoryGapsResponse:
    if not places.acquire(blocking=False):
        raise HTTPException(503, headers={"Retry-After": str(retry_after_seconds)})
    try:
        return _gaps_response(read_gaps())
    finally:
        places.release()


def _gaps_response(history: HistoryGaps) -> HistoryGapsResponse:
    return HistoryGapsResponse(
        history_start=None
        if history.history_start_ms is None
        else _instant(history.history_start_ms),
        recorded_until=None
        if history.recorded_until_ms is None
        else _instant(history.recorded_until_ms),
        gaps=[
            GapResponse(start_time=_instant(gap.start_ms), end_time=_instant(gap.end_ms))
            for gap in history.gaps
        ],
    )


def _moment_response(read_moment: ReadHistoryMomentPort, at: int) -> HistoryMomentResponse:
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
    """Build the API, admitting at most `concurrency` moments and `GAPS_PLACES` gap requests at a
    time."""
    api = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    api.add_api_route(
        "/api/v1/snapshots:lookup",
        partial(
            answer_history_moment,
            read_moment,
            read_gaps,
            BoundedSemaphore(concurrency),
            retry_after_seconds,
        ),
        response_model=HistoryMomentResponse,
        methods=["GET"],
    )
    api.add_api_route(
        "/api/v1/recordingHistory",
        partial(answer_history_gaps, read_gaps, BoundedSemaphore(GAPS_PLACES), retry_after_seconds),
        response_model=HistoryGapsResponse,
        methods=["GET"],
    )
    return api
