"""The picture at a past moment: the cut of the reports the cleaning rules kept.

Pure: no clock. Times are integer milliseconds.
"""

import math
from collections.abc import Iterable
from dataclasses import dataclass
from typing import NamedTuple

# One row of the history's positions: operator id, vehicle number, mode, Event time or none, Ingest
# time, latitude, longitude. A tuple and no dataclass: C-046 measured tuples, about 470,000 of them
# for one moment.
type PositionRow = tuple[str, str, str, int | None, int, float | None, float | None]


@dataclass(frozen=True)
class MomentWindow:
    # How far back a Vehicle's trail reaches from the moment.
    trail_ms: int
    # How long before the trail the cleaning starts, so the rules have state when the trail begins.
    warmup_ms: int
    # How long after the moment a report may be ingested and still be read.
    lookahead_ms: int
    # The least time between two points of a Vehicle's trail, and the most points it holds.
    point_spacing_ms: int
    max_points: int
    # How far a Vehicle's newest Ingest time may lie behind the newest of all before it is left out.
    age_limit_ms: int


class TrailPoint(NamedTuple):
    time_ms: int
    latitude: float
    longitude: float


@dataclass(frozen=True)
class VehicleTrail:
    operator_id: str
    vehicle_number: str
    mode: str
    ingest_time_ms: int
    points: tuple[TrailPoint, ...]


@dataclass(frozen=True)
class PastMoment:
    at_ms: int
    vehicles: tuple[VehicleTrail, ...]
    # Both empty: the reader reads no stop event yet.
    halts: tuple[()] = ()
    ended_halts: tuple[()] = ()


@dataclass
class _Collected:
    mode: str
    ingest_time_ms: int
    points: list[TrailPoint]


def build_past_moment(
    at_ms: int, kept: Iterable[tuple[PositionRow, int]], window: MomentWindow
) -> PastMoment:
    """The moment from the kept reports, each with its capped time, a Vehicle's in time order.

    A report counts when its capped time is at most the trail before `at_ms` and not after it, and
    it has a position. A Vehicle with no such report is left out.
    """
    vehicles: dict[tuple[str, str], _Collected] = {}
    oldest_ms = at_ms - window.trail_ms
    for row, time_ms in kept:
        operator_id, vehicle_number, mode, _, ingest_ms, latitude, longitude = row
        if not oldest_ms <= time_ms <= at_ms or latitude is None or longitude is None:
            continue
        # NaN and infinity are no position, as in the cleaning rules, and are no JSON number.
        if not (math.isfinite(latitude) and math.isfinite(longitude)):
            continue
        key = (operator_id, vehicle_number)
        vehicle = vehicles.get(key)
        if vehicle is None:
            vehicle = vehicles[key] = _Collected(mode, ingest_ms, [])
        vehicle.mode = mode
        vehicle.ingest_time_ms = max(vehicle.ingest_time_ms, ingest_ms)
        vehicle.points.append(TrailPoint(time_ms, latitude, longitude))
    return PastMoment(
        at_ms,
        tuple(
            VehicleTrail(*key, vehicle.mode, vehicle.ingest_time_ms, tuple(vehicle.points))
            for key, vehicle in vehicles.items()
        ),
    )
