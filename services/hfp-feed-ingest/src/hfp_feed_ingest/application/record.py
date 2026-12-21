"""The `record` stage: a VehiclePosition or a StopEvent goes to its log under its Vehicle's key."""

from hfp_feed_ingest.application.ports.outbound import SendPositionPort, SendStopEventPort
from hfp_feed_ingest.domain.record_key import record_key
from hfp_feed_ingest.generated.events import StopEvent, VehiclePosition


def record(vehicle_position: VehiclePosition, send: SendPositionPort) -> None:
    key = record_key(vehicle_position.operator_id, vehicle_position.vehicle_number)
    send(key, vehicle_position)


def record_stop(stop_event: StopEvent, send_stop_event: SendStopEventPort) -> None:
    key = record_key(stop_event.operator_id, stop_event.vehicle_number)
    send_stop_event(key, stop_event)
