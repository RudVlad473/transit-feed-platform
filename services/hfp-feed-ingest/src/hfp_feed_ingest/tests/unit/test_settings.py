import pytest
from pydantic import ValidationError

from hfp_feed_ingest.domain.feed_source import FeedSourceEnum
from hfp_feed_ingest.settings import BrokerSettings, Settings

ENVIRONMENT_NAMES = (
    "MQTT_HOST",
    "MQTT_PORT",
    "KAFKA_BOOTSTRAP_SERVERS",
    "SCHEMA_REGISTRY_URL",
    "VEHICLE_POSITION_TOPIC",
    "STOP_EVENT_TOPIC",
    "SCHEMA_PATH",
    "HEALTH_PORT",
    "TEST_ENVIRONMENT",
    "TEST_BROKER_HOST",
    "TEST_BROKER_PORT",
    "FLAG_SERVICE_URL",
)


@pytest.fixture(autouse=True)
def clean_environment(monkeypatch: pytest.MonkeyPatch) -> None:
    """Start from the two required values only, whatever the machine's environment holds."""
    for name in ENVIRONMENT_NAMES:
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv("KAFKA_BOOTSTRAP_SERVERS", "kafka:9092")
    monkeypatch.setenv("SCHEMA_REGISTRY_URL", "http://registry:8081")


def test_defaults_apply_when_only_the_required_values_are_set() -> None:
    settings = Settings()

    assert settings.mqtt_host == "mqtt.hsl.fi"
    assert settings.mqtt_port == 1883
    assert settings.vehicle_position_topic == "hfp.vehicle-position.v1"
    assert settings.stop_event_topic == "hfp.stop-event.v1"
    assert settings.schema_path == "schemas/VehiclePosition.avsc"
    assert settings.health_port == 8080


def test_by_default_the_broker_is_the_live_feed() -> None:
    settings = Settings()

    assert settings.test_environment is False
    assert settings.flag_service_url is None
    assert settings.resolve_broker(settings.start_source) == BrokerSettings("mqtt.hsl.fi", 1883)


def test_the_test_environment_selects_the_test_broker_over_the_configured_host(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("TEST_ENVIRONMENT", "true")
    monkeypatch.setenv("MQTT_HOST", "elsewhere.example")
    settings = Settings()

    broker = settings.resolve_broker(settings.start_source)

    assert broker == BrokerSettings("mosquitto", 1883)


@pytest.mark.parametrize(
    ("source", "broker"),
    [
        (FeedSourceEnum.LIVE, BrokerSettings("live.example", 8883)),
        (FeedSourceEnum.TEST, BrokerSettings("test.example", 18830)),
    ],
    ids=["live", "test"],
)
def test_each_source_has_the_broker_configured_for_it(
    monkeypatch: pytest.MonkeyPatch, source: FeedSourceEnum, broker: BrokerSettings
) -> None:
    monkeypatch.setenv("MQTT_HOST", "live.example")
    monkeypatch.setenv("MQTT_PORT", "8883")
    monkeypatch.setenv("TEST_BROKER_HOST", "test.example")
    monkeypatch.setenv("TEST_BROKER_PORT", "18830")

    resolved = Settings().resolve_broker(source)

    assert resolved == broker


def test_an_empty_flag_service_url_is_rejected(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("FLAG_SERVICE_URL", "")

    with pytest.raises(ValidationError):
        Settings()


def test_an_unreadable_test_environment_flag_is_rejected(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("TEST_ENVIRONMENT", "maybe")

    with pytest.raises(ValidationError):
        Settings()


def test_required_values_come_from_the_environment() -> None:
    settings = Settings()

    assert settings.kafka_bootstrap_servers == "kafka:9092"
    assert settings.schema_registry_url == "http://registry:8081"


def test_environment_overrides_every_default(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("MQTT_HOST", "localhost")
    monkeypatch.setenv("MQTT_PORT", "8883")
    monkeypatch.setenv("VEHICLE_POSITION_TOPIC", "drill.hfp.vehicle-position.v1")
    monkeypatch.setenv("SCHEMA_PATH", "/app/schemas/VehiclePosition.avsc")
    monkeypatch.setenv("HEALTH_PORT", "9090")

    settings = Settings()

    assert settings.mqtt_host == "localhost"
    assert settings.mqtt_port == 8883
    assert settings.vehicle_position_topic == "drill.hfp.vehicle-position.v1"
    assert settings.schema_path == "/app/schemas/VehiclePosition.avsc"
    assert settings.health_port == 9090


@pytest.mark.parametrize("name", ["MQTT_PORT", "HEALTH_PORT", "TEST_BROKER_PORT"])
@pytest.mark.parametrize("value", ["abc", "", "18.83", "0x75b"])
def test_a_non_numeric_port_is_rejected(
    monkeypatch: pytest.MonkeyPatch, name: str, value: str
) -> None:
    monkeypatch.setenv(name, value)

    with pytest.raises(ValidationError):
        Settings()


@pytest.mark.parametrize("name", ["MQTT_PORT", "HEALTH_PORT", "TEST_BROKER_PORT"])
@pytest.mark.parametrize("value", ["0", "65536", "-1"])
def test_a_port_outside_one_to_65535_is_rejected(
    monkeypatch: pytest.MonkeyPatch, name: str, value: str
) -> None:
    monkeypatch.setenv(name, value)

    with pytest.raises(ValidationError):
        Settings()


@pytest.mark.parametrize("value", ["1", "65535"])
def test_the_ends_of_the_port_range_are_accepted(
    monkeypatch: pytest.MonkeyPatch, value: str
) -> None:
    monkeypatch.setenv("MQTT_PORT", value)

    assert Settings().mqtt_port == int(value)


@pytest.mark.parametrize("name", ["KAFKA_BOOTSTRAP_SERVERS", "SCHEMA_REGISTRY_URL"])
def test_a_missing_required_value_is_rejected(monkeypatch: pytest.MonkeyPatch, name: str) -> None:
    monkeypatch.delenv(name)

    with pytest.raises(ValidationError):
        Settings()


@pytest.mark.parametrize("name", ["KAFKA_BOOTSTRAP_SERVERS", "SCHEMA_REGISTRY_URL"])
def test_an_empty_required_value_is_rejected(monkeypatch: pytest.MonkeyPatch, name: str) -> None:
    monkeypatch.setenv(name, "")

    with pytest.raises(ValidationError):
        Settings()
