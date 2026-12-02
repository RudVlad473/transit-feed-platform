"""All configuration, read once in `__main__` from environment variables (Constitution Section 1).

Environment names are the upper-case field names, with no service prefix.
"""

from typing import Annotated

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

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
    schema_path: str = "schemas/VehiclePosition.avsc"
    health_port: Port = 8080
