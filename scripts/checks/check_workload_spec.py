#!/usr/bin/env python3
"""Fail when a manifest lacks resources or probes, or commits a credential.

Reads multi-document YAML from stdin, or from --file. Exit 0 when clean, 1 on any violation, 2
when the input holds no workload (a scan that found nothing proves nothing). One output line per
violation, as `kind/name/container: reason`.

Rules: every container and initContainer of a Deployment, StatefulSet, DaemonSet, Job and CronJob
has requests and limits for cpu and memory; every container of a Deployment, StatefulSet and
DaemonSet also has readiness and liveness probes (initContainers and Job containers do not). A
Strimzi `KafkaNodePool` needs `spec.resources`, and a `Kafka` with a `topicOperator` needs
`resources` on it. The probes of the pods Strimzi creates are managed by the operator, so none is
checked. Credentials: an env entry whose name looks like a credential must not carry a literal
value, a `Secret` must not carry `data` or `stringData` (secrets are created at deploy time,
never committed), and no ConfigMap value may contain a PEM header.

Why this script stays (2026-12-09; kube-linter v0.8.3 read from its checks page and not run,
the pinned Trivy 0.76.2 run): kube-linter's resource checks default to CPU requests and memory
limits only, its probe checks are off by default and its `env-var-secret` regex is narrower than
CREDENTIAL_NAME. It has no check for the Strimzi `KafkaNodePool` and `Kafka` resources, a
committed `Secret`, a PEM header or the empty-input exit. Trivy reported the cpu and memory IDs
(KSV-0011, -0015, -0016, -0018) on a container with no `resources`, and no ID for missing
probes, a literal `DB_PASSWORD` env value or a committed `Secret`. conftest with a Rego policy
could hold every rule here, but it moves the rules into a second language and removes none of
them. Polaris was not looked up.
"""

import argparse
import re
import sys
from collections.abc import Iterator
from enum import StrEnum
from pathlib import Path
from typing import Any

import yaml


class Kind(StrEnum):
    """The manifest `kind` values the check scripts decide on; each equals the manifest string."""

    KAFKA_TOPIC = "KafkaTopic"
    DEPLOYMENT = "Deployment"
    STATEFUL_SET = "StatefulSet"
    DAEMON_SET = "DaemonSet"
    JOB = "Job"
    CRON_JOB = "CronJob"
    KAFKA_NODE_POOL = "KafkaNodePool"
    KAFKA = "Kafka"
    SECRET = "Secret"  # noqa: S105  # the Kubernetes kind named Secret, not a password
    CONFIG_MAP = "ConfigMap"
    LIST = "List"


class Probe(StrEnum):
    """The probe fields a container of a long-running workload needs."""

    READINESS = "readinessProbe"
    LIVENESS = "livenessProbe"


POD_WORKLOADS = frozenset(
    {Kind.DEPLOYMENT, Kind.STATEFUL_SET, Kind.DAEMON_SET, Kind.JOB, Kind.CRON_JOB}
)
LONG_RUNNING = frozenset({Kind.DEPLOYMENT, Kind.STATEFUL_SET, Kind.DAEMON_SET})
STRIMZI_WORKLOADS = frozenset({Kind.KAFKA_NODE_POOL, Kind.KAFKA})
CREDENTIAL_NAME = re.compile(
    r"PASSWORD|PASSWD|SECRET|TOKEN|API_KEY|APIKEY|PRIVATE_KEY|CREDENTIAL", re.IGNORECASE
)
RESOURCES_NEEDED = "resources.requests and resources.limits with cpu and memory are required"


def has_complete_resources(resources: object) -> bool:
    if not isinstance(resources, dict):
        return False
    for section in ("requests", "limits"):
        values = resources.get(section)
        if not (isinstance(values, dict) and values.get("cpu") and values.get("memory")):
            return False
    return True


def select_pod_spec(kind: str, spec: dict[str, Any]) -> dict[str, Any]:
    template = spec.get("jobTemplate", {}).get("spec", {}) if kind == Kind.CRON_JOB else spec
    pod = template.get("template", {}).get("spec", {})
    return pod if isinstance(pod, dict) else {}


def select_containers(pod: dict[str, Any], key: str) -> list[dict[str, Any]]:
    entries = pod.get(key)
    return (
        [entry for entry in entries if isinstance(entry, dict)] if isinstance(entries, list) else []
    )


def check_container(
    label: str, container: dict[str, Any], *, needs_probes: bool, violations: list[str]
) -> None:
    if not has_complete_resources(container.get("resources")):
        violations.append(f"{label}: {RESOURCES_NEEDED}")
    if needs_probes:
        violations.extend(f"{label}: no {probe}" for probe in Probe if not container.get(probe))
    for entry in select_containers(container, "env"):
        name, literal = entry.get("name"), entry.get("value")
        is_credential = isinstance(name, str) and CREDENTIAL_NAME.search(name)
        if is_credential and literal not in (None, "") and "valueFrom" not in entry:
            violations.append(
                f"{label}: env {name} has a literal value; use valueFrom.secretKeyRef"
            )


def check_pod_workload(kind: str, name: str, spec: dict[str, Any], violations: list[str]) -> None:
    pod = select_pod_spec(kind, spec)
    for container in select_containers(pod, "containers"):
        label = f"{kind}/{name}/{container.get('name', '<unnamed>')}"
        needs_probes = kind in LONG_RUNNING
        check_container(label, container, needs_probes=needs_probes, violations=violations)
    for container in select_containers(pod, "initContainers"):
        label = f"{kind}/{name}/{container.get('name', '<unnamed>')}"
        check_container(label, container, needs_probes=False, violations=violations)


def check_strimzi(kind: str, name: str, spec: dict[str, Any], violations: list[str]) -> None:
    if kind == Kind.KAFKA_NODE_POOL and not has_complete_resources(spec.get("resources")):
        violations.append(
            f"{kind}/{name}: spec.resources needs requests and limits for cpu, memory"
        )
    entity_operator = spec.get("entityOperator")
    if (
        kind == Kind.KAFKA
        and isinstance(entity_operator, dict)
        and "topicOperator" in entity_operator
    ):
        topic_operator = entity_operator["topicOperator"]
        resources = topic_operator.get("resources") if isinstance(topic_operator, dict) else None
        if not has_complete_resources(resources):
            violations.append(
                f"{kind}/{name}: topicOperator needs requests and limits for cpu, memory"
            )


def check_credentials(
    kind: str, name: str, document: dict[str, Any], violations: list[str]
) -> None:
    if kind == Kind.SECRET:
        violations.extend(
            f"Secret/{name}: {field} is committed; create secrets at deploy time"
            for field in ("data", "stringData")
            if document.get(field)
        )
    elif kind == Kind.CONFIG_MAP:
        data = document.get("data")
        for key, value in (data if isinstance(data, dict) else {}).items():
            if isinstance(value, str) and "-----BEGIN" in value:
                violations.append(f"ConfigMap/{name}: {key} contains a PEM header")


def extract_documents(documents: list[Any]) -> Iterator[dict[str, Any]]:
    for document in documents:
        if isinstance(document, dict) and document.get("kind") == Kind.LIST:
            yield from extract_documents(document.get("items") or [])
        elif isinstance(document, dict):
            yield document


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--file", type=Path, help="manifest to read instead of stdin")
    arguments = parser.parse_args(argv)

    violations: list[str] = []
    workloads = 0
    try:
        text = arguments.file.read_text(encoding="utf-8") if arguments.file else sys.stdin.read()
        documents = list(extract_documents(list(yaml.safe_load_all(text))))
    except (OSError, UnicodeDecodeError, yaml.YAMLError) as error:
        violations.append(f"input: cannot parse YAML, so its workloads are unchecked: {error}")
        documents = []

    for document in documents:
        kind = str(document.get("kind"))
        metadata = document.get("metadata")
        name = str(metadata.get("name", "<unnamed>")) if isinstance(metadata, dict) else "<unnamed>"
        spec = document.get("spec")
        spec = spec if isinstance(spec, dict) else {}
        if kind in POD_WORKLOADS:
            workloads += 1
            check_pod_workload(kind, name, spec, violations)
        elif kind in STRIMZI_WORKLOADS:
            workloads += 1
            check_strimzi(kind, name, spec, violations)
        check_credentials(kind, name, document, violations)

    for violation in violations:
        print(violation)
    print(f"checked {workloads} workloads")
    if violations:
        return 1
    return 2 if workloads == 0 else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
