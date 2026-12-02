"""The `record` stage: a VehiclePosition goes to the event log as a keyed Avro record."""

from collections.abc import Callable

from hfp_feed_ingest.generated.events import VehiclePosition

Send = Callable[[str, dict[str, object]], None]
"""Takes a record key and the record as an Avro dict."""


# One-way door (ADR 0001, domain ADR 0001): a different key re-places every Vehicle's records
# on other partitions and breaks per-Vehicle ordering for data already in the topic.
def record_key(operator_id: str, vehicle_number: str) -> str:
    return f"{operator_id}/{vehicle_number}"


def to_avro(vehicle_position: VehiclePosition) -> dict[str, object]:
    return dict(vehicle_position.asdict())


def record(vehicle_position: VehiclePosition, send: Send) -> None:
    key = record_key(vehicle_position.operator_id, vehicle_position.vehicle_number)
    send(key, to_avro(vehicle_position))
