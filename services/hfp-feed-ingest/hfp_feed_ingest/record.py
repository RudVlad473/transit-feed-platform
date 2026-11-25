"""The `record` stage: a VehiclePosition becomes a keyed Avro record on the event log."""

from hfp_feed_ingest.generated.events import VehiclePosition


# One-way door (ADR 0001, domain ADR 0001): a different key re-places every Vehicle's records
# on other partitions and breaks per-Vehicle ordering for data already in the topic.
def record_key(operator_id: str, vehicle_number: str) -> str:
    return f"{operator_id}/{vehicle_number}"


def to_avro(vehicle_position: VehiclePosition) -> dict[str, object]:
    return dict(vehicle_position.asdict())
