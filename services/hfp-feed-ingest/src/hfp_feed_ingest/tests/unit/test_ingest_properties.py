"""Properties of the ingest's own logic over generated topics and payloads.

The schema registry is the client's in-memory mock and the producer a recorder, so nothing here
checks the Kafka or registry hop. Expected values are counts and comparisons, never a rebuilt key.
"""

import json
import os
import subprocess
import sys
from contextlib import redirect_stdout
from datetime import date, datetime, timedelta, timezone
from functools import partial
from io import StringIO
from pathlib import Path
from typing import cast

import pytest
from confluent_kafka import Producer
from confluent_kafka.schema_registry import Schema, SchemaRegistryClient
from confluent_kafka.schema_registry.avro import AvroSerializer
from hypothesis import event, given, settings
from hypothesis import strategies as st

from hfp_feed_ingest.adapters.outbound.event_log import EventLogProducer, ValueSerializer
from hfp_feed_ingest.application.ingest_message import ingest_message
from hfp_feed_ingest.domain.feed_source import FeedSourceEnum
from hfp_feed_ingest.tests.hsl_example import (
    VEHICLE_POSITION_SCHEMA,
    example_payload,
    example_topic,
    fixed_clock,
)

EVENT_LOG_TOPIC = "hfp.vehicle-position.v1"
JOURNEY_PREFIX = "/hfp/v2/journey/ongoing/"
SERVICE_ROOT = Path(__file__).parents[4]
SEED_PROBE = """
from hypothesis import given, settings
from hypothesis import strategies as st


@settings(max_examples=20, database=None)
@given(st.integers())
def test_probe(number: int) -> None:
    print(f"drawn {number}")
"""


class StubProducer:
    """Counts what the event log hands the Kafka client, without a client."""

    def __init__(self) -> None:
        self.produced: list[str] = []

    def produce(self, topic: str, **message: object) -> None:
        self.produced.append(topic)

    def poll(self, timeout: float) -> int:
        return 0


def journey_topic(levels: list[str]) -> str:
    return JOURNEY_PREFIX + "/".join(levels)


def vehicle_topic(operator_id: str, vehicle_number: str) -> str:
    return journey_topic(
        ["vp", "bus", operator_id, vehicle_number, "1069", "1", "Malmi", "07:20", "1130106"]
    )


def mostly(*known: str) -> st.SearchStrategy[str]:
    return st.one_of(st.sampled_from(known), st.text())


# Event type, mode, operator id and vehicle number are each known half the time, then anything.
RANDOM_LEVELS = st.tuples(
    mostly("vp", "arr", "dep"),
    mostly("bus", "tram"),
    mostly("0055"),
    mostly("01216"),
    st.lists(st.text(), max_size=10),
).map(lambda parts: journey_topic([*parts[:4], *parts[4]]))
# A known vehicle with random descriptors, so that the payload is read often.
KNOWN_VEHICLE = st.lists(st.text(), min_size=5, max_size=8).map(
    lambda rest: journey_topic(["vp", "bus", "0055", "01216", *rest])
)
TOPICS = st.one_of(st.text(), RANDOM_LEVELS, KNOWN_VEHICLE)
PAYLOADS = st.one_of(st.binary(), st.just(example_payload()))

OPERATOR_IDS = st.from_regex(r"[0-9]{4}", fullmatch=True)
VEHICLE_NUMBERS = st.from_regex(r"[0-9]{5}", fullmatch=True)
CONTRACTOR_IDS = st.integers(min_value=0, max_value=9999)

# Small values reach the send; unbounded ones leave int32.
INTEGERS = st.one_of(st.none(), st.integers(min_value=-1000, max_value=1000), st.integers())
OFFSETS = st.integers(min_value=-1439, max_value=1439).map(
    lambda minutes: timezone(timedelta(minutes=minutes))
)
# The first and last day a datetime holds are drawn on purpose: an offset moves them out of range.
INSTANTS = st.one_of(
    st.datetimes(timezones=OFFSETS),
    st.datetimes(max_value=datetime.min + timedelta(days=1), timezones=OFFSETS),
    st.datetimes(min_value=datetime.max - timedelta(days=1), timezones=OFFSETS),
).map(datetime.isoformat)
TEXTS = st.one_of(st.none(), st.text(max_size=20))
NUMBERS = st.one_of(st.none(), st.floats())
POSITION_REPORT_FIELDS = st.fixed_dictionaries(
    {"tst": INSTANTS},
    optional={
        "dir": st.sampled_from(["1", "2", None]),
        "dl": INTEGERS,
        "oper": INTEGERS,
        "hdg": INTEGERS,
        "tsi": INTEGERS,
        "stop": st.one_of(TEXTS, st.integers()),
        "desi": TEXTS,
        "start": TEXTS,
        "oday": st.one_of(st.none(), st.dates().map(date.isoformat)),
        "spd": NUMBERS,
        "lat": NUMBERS,
        "long": NUMBERS,
    },
)
# One integer alone: among many wild fields, one that is still bounded gets the message refused
# and hides a bound missing from another.
ONE_INTEGER = st.builds(
    lambda name, value: {"tst": "2019-05-23T14:15:16Z", name: value},
    st.sampled_from(["dl", "oper", "hdg"]),
    st.integers(),
)
POSITION_REPORTS = st.one_of(POSITION_REPORT_FIELDS, ONE_INTEGER)


@pytest.fixture(scope="module")
def serialize_value() -> ValueSerializer:
    schema = VEHICLE_POSITION_SCHEMA.read_text(encoding="utf-8")
    registry = SchemaRegistryClient.new_client({"url": "mock://ingest-properties"})
    registry.register_schema(f"{EVENT_LOG_TOPIC}-value", Schema(schema, "AVRO"))
    serializer: ValueSerializer = AvroSerializer(
        registry, schema, conf={"auto.register.schemas": False, "use.latest.version": True}
    )
    return serializer


def sent_keys(messages: list[tuple[str, bytes]]) -> list[str]:
    keys: list[str] = []
    set_aside: list[object] = []
    for topic, payload in messages:
        ingest_message(
            topic,
            payload,
            clock=fixed_clock,
            send=lambda key, _: keys.append(key),
            send_stop_event=lambda key, _: keys.append(key),
            reject=lambda letter: set_aside.append(letter),
            count_rejected=lambda reason: set_aside.append(reason),
            ignore=lambda event_type: set_aside.append(event_type),
        )
    return keys


def examples_drawn_under_ci(probe_dir: Path, seed: int) -> list[str]:
    """Run the probe in its own pytest, with CI set and the service's conftest.py as a plugin."""
    run = subprocess.run(  # noqa: S603  # the executable is this interpreter, the arguments are ours
        [sys.executable, "-m", "pytest", "-s", "-p", "conftest", f"--hypothesis-seed={seed}"],
        cwd=probe_dir,
        env=os.environ | {"CI": "1", "PYTHONPATH": str(SERVICE_ROOT)},
        capture_output=True,
        text=True,
        check=True,
    )
    return [line for line in run.stdout.splitlines() if line.startswith("drawn ")]


def test_hypothesis_draws_other_examples_from_another_seed_also_under_ci(tmp_path: Path) -> None:
    (tmp_path / "pytest.ini").write_text("[pytest]\n", encoding="utf-8")
    (tmp_path / "test_probe.py").write_text(SEED_PROBE, encoding="utf-8")

    first, second = (examples_drawn_under_ci(tmp_path, seed) for seed in (1, 2))

    assert first
    assert second
    assert first != second


@given(topic=TOPICS, payload=PAYLOADS)
def test_ingest_message_sends_or_logs_exactly_once_under_any_topic_and_payload(
    topic: str, payload: bytes
) -> None:
    keys: list[str] = []
    set_aside: list[object] = []
    log = StringIO()

    with redirect_stdout(log):
        ingest_message(
            topic,
            payload,
            clock=fixed_clock,
            send=lambda key, _: keys.append(key),
            send_stop_event=lambda key, _: keys.append(key),
            reject=lambda letter: set_aside.append(letter),
            count_rejected=lambda reason: set_aside.append(reason),
            ignore=lambda event_type: set_aside.append(event_type),
        )

    assert len(keys) + len(log.getvalue().splitlines()) == 1


@given(
    operator_id=OPERATOR_IDS,
    vehicle_number=VEHICLE_NUMBERS,
    operating_contractor_id=CONTRACTOR_IDS,
    copies=st.integers(min_value=2, max_value=20),
)
def test_ingest_message_sends_each_copy_of_a_valid_message_once_under_one_key(
    operator_id: str, vehicle_number: str, operating_contractor_id: int, copies: int
) -> None:
    message = (
        vehicle_topic(operator_id, vehicle_number),
        example_payload(oper=operating_contractor_id),
    )

    keys = sent_keys([message] * copies)

    assert len(keys) == copies
    assert len(set(keys)) == 1


@given(
    operator_id=OPERATOR_IDS,
    vehicle_number=VEHICLE_NUMBERS,
    operating_contractor_ids=st.lists(CONTRACTOR_IDS, min_size=2, max_size=2, unique=True),
)
def test_ingest_message_keeps_the_key_when_only_the_operating_contractor_changes(
    operator_id: str, vehicle_number: str, operating_contractor_ids: list[int]
) -> None:
    topic = vehicle_topic(operator_id, vehicle_number)

    keys = sent_keys(
        [(topic, example_payload(oper=contractor_id)) for contractor_id in operating_contractor_ids]
    )

    assert len(keys) == 2
    assert len(set(keys)) == 1


@given(
    operator_ids=st.lists(OPERATOR_IDS, min_size=2, max_size=2, unique=True),
    vehicle_number=VEHICLE_NUMBERS,
    operating_contractor_id=CONTRACTOR_IDS,
)
def test_ingest_message_changes_the_key_when_the_topic_operator_changes(
    operator_ids: list[str], vehicle_number: str, operating_contractor_id: int
) -> None:
    payload = example_payload(oper=operating_contractor_id)

    keys = sent_keys(
        [(vehicle_topic(operator_id, vehicle_number), payload) for operator_id in operator_ids]
    )

    assert len(set(keys)) == 2


@settings(max_examples=500)
@given(fields=POSITION_REPORTS)
def test_the_event_log_takes_or_refuses_every_position_report_without_raising(
    serialize_value: ValueSerializer, fields: dict[str, object]
) -> None:
    producer = StubProducer()
    event_log = EventLogProducer(
        cast("Producer", producer), EVENT_LOG_TOPIC, "hfp.dlq.v1", serialize_value
    )
    payload = json.dumps({"VP": fields}).encode("utf-8")
    set_aside: list[object] = []
    log = StringIO()

    with redirect_stdout(log):
        ingest_message(
            example_topic(),
            payload,
            clock=fixed_clock,
            send=partial(event_log.send, feed_source=FeedSourceEnum.TEST),
            send_stop_event=partial(event_log.send_stop_event, feed_source=FeedSourceEnum.TEST),
            reject=lambda letter: set_aside.append(letter),
            count_rejected=lambda reason: set_aside.append(reason),
            ignore=lambda event_type: set_aside.append(event_type),
        )

    event("produced" if producer.produced else "refused")
    assert len(producer.produced) + len(log.getvalue().splitlines()) == 1
