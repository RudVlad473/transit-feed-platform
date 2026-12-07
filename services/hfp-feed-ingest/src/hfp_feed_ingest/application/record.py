"""The `record` stage: a VehiclePosition or a StopEvent goes to its log as a keyed Avro record."""

from hfp_feed_ingest.application.ports.outbound import Send, SendStopEvent
from hfp_feed_ingest.domain.record_key import record_key
from hfp_feed_ingest.generated.events import StopEvent, VehiclePosition


def to_avro(normalized: VehiclePosition | StopEvent) -> dict[str, object]:
    return dict(normalized.asdict())


def record(vehicle_position: VehiclePosition, send: Send) -> None:
    key = record_key(vehicle_position.operator_id, vehicle_position.vehicle_number)
    send(key, to_avro(vehicle_position))


def record_stop(stop_event: StopEvent, send_stop_event: SendStopEvent) -> None:
    key = record_key(stop_event.operator_id, stop_event.vehicle_number)
    send_stop_event(key, to_avro(stop_event))
