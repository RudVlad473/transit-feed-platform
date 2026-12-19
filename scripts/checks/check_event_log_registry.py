#!/usr/bin/env python3
"""Fail when a topic manifest differs from the recorded event-log decision.

Reads multi-document YAML (the rendered overlay) from stdin, or from --file, and compares it with
`contracts/event-log.json`, where the partition count, the retention and the producer's
partitioner are recorded once. Exit 0 when clean, 1 on any violation, 2 when the input holds no
KafkaTopic (a scan that found nothing proves nothing). One output line per violation.

A topic cannot be added or changed without a recorded decision.

Why this script stays (2026-12-09; conftest v0.71.1 read from its docs and `yq` considered,
neither run): the comparisons of topic manifests with the record fit yq queries or a Rego policy,
but these do not: the partitioner string in the dict literals of
`shared/libs/event-log/python/src/event_log_client/producer.py` (Python source), the schema file of
each subject existing (a file lookup) and the exit 2 on an input with no KafkaTopic. A replacement
would leave those for another mechanism and add a second language.
"""

import argparse
import ast
import json
import re
import sys
from pathlib import Path
from typing import Any

import yaml
from check_workload_spec import extract_documents
from manifest_kind import Kind

TOPIC_NAME = re.compile(r"^(drill\.)?[a-z][a-z0-9-]*\.[a-z][a-z0-9-]*(\.[a-z0-9-]+)?\.v[0-9]+$")
MILLISECONDS_PER_DAY = 86_400_000
# A set, so the phase 2 records, whose values are not decided yet, stay out of the check, as do
# the records no phase creates (null).
CHECKED_PHASES = frozenset({1, 3, 4})
DECIDED_FIELDS = ("partitions", "retention_bytes", "timestamp_type")
TIMESTAMP_TYPE_SETTING = "message.timestamp.type"


def get_name(document: dict[str, Any]) -> str:
    metadata = document.get("metadata")
    return str(metadata.get("name", "<unnamed>")) if isinstance(metadata, dict) else "<unnamed>"


def select_mapping(value: object) -> dict[str, Any]:
    return value if isinstance(value, dict) else {}


def format_phases() -> str:
    return ", ".join(str(phase) for phase in sorted(CHECKED_PHASES))


def get_retention_ms(entry: dict[str, Any]) -> int | None:
    if entry.get("retention_ms") is not None:
        return int(entry["retention_ms"])
    if entry.get("retention_days") is not None:
        return int(entry["retention_days"]) * MILLISECONDS_PER_DAY
    return None


def check_topic_name(label: str, name: str, violations: list[str]) -> None:
    if not TOPIC_NAME.fullmatch(name):
        violations.append(
            f"{label}: name does not match [drill.]<namespace>.<noun>[.<window>].v<N> in lowercase"
        )


def check_manifest_setting(
    label: str, setting: str, found: object, recorded: object, violations: list[str]
) -> None:
    if found is None:
        violations.append(f"{label}: {setting} is not set, the record says {recorded}")
    elif str(found) != str(recorded):
        violations.append(f"{label}: {setting} is {found}, the record says {recorded}")


def check_manifest_topic(
    document: dict[str, Any], recorded: dict[str, dict[str, Any]], violations: list[str]
) -> None:
    name = get_name(document)
    label = f"{Kind.KAFKA_TOPIC}/{name}"
    check_topic_name(label, name, violations)
    entry = recorded.get(name)
    if entry is None:
        violations.append(f"{label}: not recorded in the event log")
        return
    if entry.get("created_in_phase") not in CHECKED_PHASES:
        violations.append(
            f"{label}: recorded for phase {entry.get('created_in_phase')}, "
            f"not one of phases {format_phases()}"
        )
        return
    spec = select_mapping(document.get("spec"))
    config = select_mapping(spec.get("config"))
    if entry.get("partitions") is not None:
        check_manifest_setting(
            label, "spec.partitions", spec.get("partitions"), entry["partitions"], violations
        )
    retention_ms = get_retention_ms(entry)
    if retention_ms is not None:
        check_manifest_setting(
            label, "retention.ms", config.get("retention.ms"), retention_ms, violations
        )
    if entry.get("retention_bytes") is not None:
        check_manifest_setting(
            label,
            "retention.bytes",
            config.get("retention.bytes"),
            entry["retention_bytes"],
            violations,
        )
    if entry.get("timestamp_type") is not None:
        check_manifest_setting(
            label,
            TIMESTAMP_TYPE_SETTING,
            config.get(TIMESTAMP_TYPE_SETTING),
            entry["timestamp_type"],
            violations,
        )


def check_recorded_topics(
    recorded: dict[str, dict[str, Any]], manifest_names: set[str], violations: list[str]
) -> None:
    for name, entry in recorded.items():
        label = f"recorded topic {name}"
        check_topic_name(label, name, violations)
        phase = entry.get("created_in_phase")
        if phase not in CHECKED_PHASES:
            continue
        violations.extend(
            f"{label}: {field} is null in the record"
            for field in DECIDED_FIELDS
            if entry.get(field) is None
        )
        if get_retention_ms(entry) is None:
            violations.append(
                f"{label}: neither retention_days nor retention_ms is set in the record"
            )
        # With no KafkaTopic at all the input is the wrong one (exit 2), so nothing is "missing".
        if manifest_names and name not in manifest_names:
            violations.append(f"{label}: recorded for phase {phase} but no KafkaTopic creates it")


def check_kafka(document: dict[str, Any], violations: list[str]) -> None:
    config = select_mapping(
        select_mapping(select_mapping(document.get("spec")).get("kafka")).get("config")
    )
    if str(config.get("auto.create.topics.enable", True)).lower() != "false":
        violations.append(
            f"{Kind.KAFKA}/{get_name(document)}: auto.create.topics.enable is not false, "
            "so a topic could exist without a manifest"
        )


def extract_partitioner_literals(source: str) -> list[str]:
    """Every string assigned to a `"partitioner"` key of a dict literal in the source."""
    literals: list[str] = []
    for node in ast.walk(ast.parse(source)):
        if isinstance(node, ast.Dict):
            for key, value in zip(node.keys, node.values, strict=True):
                if (
                    isinstance(key, ast.Constant)
                    and key.value == "partitioner"
                    and isinstance(value, ast.Constant)
                    and isinstance(value.value, str)
                ):
                    literals.append(value.value)
    return literals


def check_partitioner(record_path: Path, expected: object, violations: list[str]) -> None:
    try:
        literals = extract_partitioner_literals(record_path.read_text(encoding="utf-8"))
    except (OSError, UnicodeDecodeError, SyntaxError) as error:
        violations.append(f"ingest record: cannot read {record_path}: {error}")
        return
    if not literals:
        violations.append(f"ingest record: no partitioner literal found in {record_path}")
    violations.extend(
        f"ingest record: partitioner is {literal}, the record says {expected}"
        for literal in literals
        if literal != expected
    )


def check_subjects(event_log: dict[str, Any], repo_root: Path, violations: list[str]) -> None:
    for subject in event_log.get("subjects") or []:
        if subject.get("register_in_phase") not in CHECKED_PHASES:
            continue
        schema = subject.get("schema")
        if not isinstance(schema, str) or not (repo_root / schema).is_file():
            violations.append(f"subject {subject.get('name')}: schema file {schema} does not exist")


def load_event_log(path: Path, violations: list[str]) -> dict[str, Any]:
    try:
        loaded = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, UnicodeDecodeError, json.JSONDecodeError) as error:
        violations.append(f"event log: cannot read {path}: {error}")
        return {}
    if not isinstance(loaded, dict):
        violations.append(f"event log: {path} is not a JSON object")
        return {}
    return loaded


def load_documents(file: Path | None, violations: list[str]) -> list[dict[str, Any]]:
    try:
        text = file.read_text(encoding="utf-8") if file else sys.stdin.read()
        return list(extract_documents(list(yaml.safe_load_all(text))))
    except (OSError, UnicodeDecodeError, yaml.YAMLError) as error:
        violations.append(f"input: cannot parse YAML, so its topics are unchecked: {error}")
        return []


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--file", type=Path, help="manifest to read instead of stdin")
    parser.add_argument("--event-log", type=Path, default=Path("contracts/event-log.json"))
    parser.add_argument(
        "--ingest-record",
        type=Path,
        default=Path("shared/libs/event-log/python/src/event_log_client/producer.py"),
    )
    parser.add_argument("--repo-root", type=Path, default=Path())
    arguments = parser.parse_args(argv)

    violations: list[str] = []
    event_log = load_event_log(arguments.event_log, violations)
    recorded = {
        str(entry.get("name")): entry
        for entry in event_log.get("topics") or []
        if isinstance(entry, dict)
    }
    documents = load_documents(arguments.file, violations)
    manifests = [document for document in documents if document.get("kind") == Kind.KAFKA_TOPIC]

    for document in manifests:
        check_manifest_topic(document, recorded, violations)
    for document in documents:
        if document.get("kind") == Kind.KAFKA:
            check_kafka(document, violations)
    check_recorded_topics(recorded, {get_name(manifest) for manifest in manifests}, violations)
    if event_log:
        expected_partitioner = event_log.get("producer_partitioner")
        check_partitioner(arguments.ingest_record, expected_partitioner, violations)
        check_subjects(event_log, arguments.repo_root, violations)

    for violation in violations:
        print(violation)
    print(f"checked {len(manifests)} topics")
    if violations:
        return 1
    return 2 if not manifests else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
