"""All configuration (Constitution Section 1): what the environment sets, and the tunables.

`Settings` is read once in `__main__` from environment variables, whose names are the upper-case
field names with no service prefix. The module-level values are fixed in code: they are not fields
of `Settings`, and no environment variable changes them.
"""

from dataclasses import dataclass
from datetime import timedelta
from enum import IntEnum
from typing import Annotated

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

LIVENESS_TIMEOUT = timedelta(seconds=120)

# A compact VP payload is about 400 bytes; the cap leaves room for fields HSL adds.
MAX_PAYLOAD_BYTES = 8192

# REQUIREMENTS ING-04's assumed bound, to be tuned from one measured day. A Delay beyond it is
# recorded as unknown.
MAX_ABS_DELAY_SECONDS = 7200


@dataclass(frozen=True)
class ProducerWaitSettings:
    full_queue_poll_seconds: float
    flush_seconds: float


PRODUCER_WAIT = ProducerWaitSettings(full_queue_poll_seconds=1.0, flush_seconds=10.0)


@dataclass(frozen=True)
class BrokerSettings:
    host: str
    port: int


TEST_BROKER = BrokerSettings(host="mosquitto", port=1883)

# The first levels, split on `/`, of every topic the service subscribes to and parses.
ONGOING_JOURNEY_PREFIX = ["", "hfp", "v2", "journey", "ongoing"]


class ReconnectDelaySeconds(IntEnum):
    MIN = 1
    MAX = 30


Port = Annotated[int, Field(ge=1, le=65535)]
NonEmpty = Annotated[str, Field(min_length=1)]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(frozen=True)

    mqtt_host: str = "mqtt.hsl.fi"
    mqtt_port: Port = 1883
    kafka_bootstrap_servers: NonEmpty
    schema_registry_url: NonEmpty
    vehicle_position_topic: str = "hfp.vehicle-position.v1"
    dlq_topic: str = "hfp.dlq.v1"
    stop_event_topic: str = "hfp.stop-event.v1"
    schema_path: str = "schemas/VehiclePosition.avsc"
    health_port: Port = 8080
    test_environment: bool = False

    def broker_address(self) -> tuple[str, int]:
        if self.test_environment:
            return (TEST_BROKER.host, TEST_BROKER.port)
        return (self.mqtt_host, self.mqtt_port)
