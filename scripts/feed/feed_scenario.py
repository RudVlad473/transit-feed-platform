"""The feed emulator's scenario: its model, parser and rendering to MQTT messages."""

from dataclasses import dataclass
from datetime import datetime

from pydantic import BaseModel


class Scenario(BaseModel):
    pass


@dataclass(frozen=True)
class PublishedMessage:
    wait_seconds: float
    topic: str
    payload: bytes


def parse_scenario(raw: bytes) -> Scenario:
    return Scenario.model_validate_json(raw)


def render_scenario(scenario: Scenario, publish_start: datetime) -> list[PublishedMessage]:
    return []


def scenario_schema() -> str:
    return "{}"
