#!/usr/bin/env python3
"""Fail when a rendered overlay carries the ingest's test mode.

Reads multi-document YAML from stdin. Exit 0 when clean, 1 on any violation, 2 when the input
holds no Kubernetes object. One output line per violation, as `kind/name: reason`.

Test mode is the ingest's TEST_ENVIRONMENT setting, as a ConfigMap key or an env entry, and the
broker it then connects to: an object named or labelled mosquitto, or a mosquitto image. The
setting's name is compared whatever its case, because the ingest reads it that way.
"""

import sys
from collections.abc import Iterator
from typing import Any

import yaml

SETTING = "TEST_ENVIRONMENT"
BROKER = "mosquitto"
BROKER_IMAGES = frozenset({"mosquitto", "eclipse-mosquitto"})


def is_setting(name: object) -> bool:
    return isinstance(name, str) and name.upper() == SETTING


def mappings(node: object) -> Iterator[dict[Any, Any]]:
    """Every mapping of a document, so a pod spec is found at whatever depth its kind puts it."""
    if isinstance(node, dict):
        yield node
        for value in node.values():
            yield from mappings(value)
    elif isinstance(node, list):
        for item in node:
            yield from mappings(item)


def repository_name(image: str) -> str:
    return image.split("@")[0].rsplit("/", 1)[-1].split(":")[0]


def reasons(document: dict[str, Any], name: str) -> Iterator[str]:
    labels = document.get("metadata", {}).get("labels") or {}
    if BROKER in name or BROKER in labels.values():
        yield "is named or labelled as the test broker"
    if document["kind"] == "ConfigMap" and any(map(is_setting, document.get("data") or {})):
        yield f"data sets {SETTING}"
    for mapping in mappings(document):
        env = mapping.get("env")
        if isinstance(env, list) and any(is_setting(entry.get("name")) for entry in env):
            yield f"env sets {SETTING}"
        image = mapping.get("image")
        if isinstance(image, str) and repository_name(image) in BROKER_IMAGES:
            yield f"runs the test broker's image {image}"


def main() -> int:
    documents = [
        document
        for document in yaml.safe_load_all(sys.stdin.read())
        if isinstance(document, dict) and "kind" in document
    ]
    violations = []
    for document in documents:
        name = str(document.get("metadata", {}).get("name", "<unnamed>"))
        violations.extend(
            f"{document['kind']}/{name}: {reason}" for reason in reasons(document, name)
        )

    for violation in violations:
        print(violation)
    if not documents:
        print("no Kubernetes object in the input, so nothing was checked", file=sys.stderr)
        return 2
    print(f"checked {len(documents)} objects", file=sys.stderr)
    return 1 if violations else 0


if __name__ == "__main__":
    sys.exit(main())
