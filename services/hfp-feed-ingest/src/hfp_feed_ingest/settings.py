"""All configuration (Constitution Section 1): what the environment sets, and the tunables.

`Settings` is read once in `__main__` from environment variables, whose names are the upper-case
field names with no service prefix. The module-level values are fixed in code: they are not fields
of `Settings`, and no environment variable changes them.
"""

from datetime import timedelta
from enum import IntEnum
from typing import Annotated

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

LIVENESS_TIMEOUT = timedelta(seconds=120)

# A compact VP payload is about 400 bytes; the cap leaves room for fields HSL adds.
MAX_PAYLOAD_BYTES = 8192

# REQUIREMENTS ING-04's assumed bound on the Delay, to be tuned from one measured day.
MAX_ABS_DELAY_SECONDS = 7200

POLL_ON_FULL_QUEUE_SECONDS = 1.0
FLUSH_SECONDS = 10.0


TEST_BROKER_HOST = "mosquitto"
TEST_BROKER_PORT = 1883


class ReconnectDelaySeconds(IntEnum):
    MIN = 1
    MAX = 30


Port = Annotated[int, Field(ge=1, le=65535)]
NonEmpty = Annotated[str, Field(min_length=1)]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(frozen=True)

    mqtt_host: str = "mqtt.hsl.fi"
    mqtt_port: Port = 1883
    mqtt_topic_filter: str = "/hfp/v2/journey/ongoing/vp/#"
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
            return (TEST_BROKER_HOST, TEST_BROKER_PORT)
        return (self.mqtt_host, self.mqtt_port)
