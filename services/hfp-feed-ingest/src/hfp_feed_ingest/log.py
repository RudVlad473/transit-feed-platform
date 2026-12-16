"""The ingest's log event names."""

from enum import StrEnum


class LogEvent(StrEnum):
    BROKER_SELECTED = "broker_selected"
    FLAG_UNREAD = "flag_unread"
    MQTT_CONNECTED = "mqtt_connected"
    MQTT_DISCONNECTED = "mqtt_disconnected"
    PARSE_FAILURE = "parse_failure"
    IGNORED = "ignored"
    RECORD_DROPPED = "record_dropped"
    DELIVERY_FAILED = "delivery_failed"
