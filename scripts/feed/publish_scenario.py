#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.13"
# dependencies = ["paho-mqtt==2.2.0", "pydantic==2.14.4"]
# ///
"""The feed emulator: publish a scenario to the test broker as HSL's producer would.

    scripts/feed/publish_scenario.py SCENARIO                  # to the test broker
    scripts/feed/publish_scenario.py SCENARIO --dry-run        # one JSON line per message
    scripts/feed/publish_scenario.py --schema                  # the scenario's JSON Schema

The test broker is the nonprod cluster's, reached through
`mise run nonprod:run -- <this command>` on the `test_broker_port` that
`project.toml` records under `[nonprod]`. The format is
`contracts/scenario.schema.json`. Event times count back from the moment the publishing starts, once
the broker has accepted the connection.

Exit status 0 when every message is acknowledged; 1 when the scenario cannot be read or is invalid
(nothing is published) or when publishing fails (the messages before the failure stay published);
2 for bad usage.
"""

import argparse
import json
import sys
import threading
import time
import tomllib
from dataclasses import dataclass
from datetime import UTC, datetime
from functools import partial
from pathlib import Path

import paho.mqtt.client as mqtt
from feed_scenario import Scenario, parse_scenario, render_scenario, scenario_schema
from pydantic import ValidationError

PROJECT_SETTINGS_FILE = Path(__file__).resolve().parents[2] / "project.toml"


@dataclass(frozen=True)
class Timeouts:
    """How long the publisher waits for the broker, in seconds."""

    connect_seconds: int
    acknowledge_seconds: int


TIMEOUTS = Timeouts(connect_seconds=10, acknowledge_seconds=10)


def load_test_broker_port() -> int:
    settings = tomllib.loads(PROJECT_SETTINGS_FILE.read_text(encoding="utf-8"))
    return int(settings["nonprod"]["test_broker_port"])


DEFAULT_BROKER = f"127.0.0.1:{load_test_broker_port()}"


def broker_address(value: str) -> tuple[str, int]:
    host, _, port = value.rpartition(":")
    if not host or not port.isdecimal() or not 1 <= int(port) <= 65535:
        raise argparse.ArgumentTypeError(f"{value!r} is not host:port")
    return host, int(port)


def handle_connect(
    connected: threading.Event, _client, _userdata, _flags, reason_code, _properties
):
    if not reason_code.is_failure:
        connected.set()


def publish(scenario: Scenario, host: str, port: int) -> int:
    """Publish with QoS 1, one message at a time; return how many were acknowledged."""
    connected = threading.Event()
    client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2)
    client.on_connect = partial(handle_connect, connected)
    client.connect(host, port)
    client.loop_start()
    try:
        if not connected.wait(TIMEOUTS.connect_seconds):
            raise TimeoutError(f"{host}:{port} did not accept in {TIMEOUTS.connect_seconds} s")
        messages = render_scenario(scenario, datetime.now(UTC))
        for number, message in enumerate(messages, 1):
            time.sleep(message.wait_seconds)
            sent = client.publish(message.topic, message.payload, qos=1)
            sent.wait_for_publish(TIMEOUTS.acknowledge_seconds)
            if not sent.is_published():
                raise TimeoutError(
                    f"message {number} of {len(messages)} was not acknowledged in"
                    f" {TIMEOUTS.acknowledge_seconds} s"
                )
    finally:
        client.disconnect()
        client.loop_stop()
    return len(messages)


def main() -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("scenario", nargs="?", type=Path, help="a scenario JSON file")
    parser.add_argument(
        "--broker",
        type=broker_address,
        default=DEFAULT_BROKER,
        help=f"host:port (default {DEFAULT_BROKER})",
    )
    parser.add_argument("--dry-run", action="store_true", help="print the messages, send nothing")
    parser.add_argument("--schema", action="store_true", help="print the scenario's JSON Schema")
    args = parser.parse_args()

    if args.schema:
        sys.stdout.write(scenario_schema())
        return 0
    if args.scenario is None:
        parser.error("a scenario path is required")
    try:
        scenario = parse_scenario(args.scenario.read_bytes())
    except (OSError, ValidationError) as error:
        print(f"nothing published, cannot use {args.scenario}: {error}", file=sys.stderr)
        return 1

    if args.dry_run:
        for message in render_scenario(scenario, datetime.now(UTC)):
            line = {
                "wait_seconds": message.wait_seconds,
                "topic": message.topic,
                "payload": message.payload.decode(),
            }
            print(json.dumps(line))
        return 0

    host, port = args.broker
    try:
        published = publish(scenario, host, port)
    except (OSError, RuntimeError, ValueError) as error:
        print(f"publishing to {host}:{port} failed: {error}", file=sys.stderr)
        return 1
    print(f"published {published} messages to {host}:{port}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
