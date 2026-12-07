"""The `record` stage: a VehiclePosition goes to the event log as a keyed Avro record."""

from hfp_feed_ingest.application.ports.outbound import Send
from hfp_feed_ingest.generated.events import VehiclePosition


# One-way door: do not change the key (ADR 0001, domain ADR 0001).
def record_key(operator_id: str, vehicle_number: str) -> str:
    return f"{operator_id}/{vehicle_number}"


def to_avro(vehicle_position: VehiclePosition) -> dict[str, object]:
    return dict(vehicle_position.asdict())


def record(vehicle_position: VehiclePosition, send: Send) -> None:
    key = record_key(vehicle_position.operator_id, vehicle_position.vehicle_number)
    send(key, to_avro(vehicle_position))
