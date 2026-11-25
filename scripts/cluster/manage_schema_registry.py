#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.13"
# dependencies = []
# ///
"""Manage subjects of a Confluent Schema Registry.

    scripts/cluster/manage_schema_registry.py register --registry-url http://localhost:8081 \\
        --subject hfp.vehicle-position.v1-value --schema-file schemas/VehiclePosition.avsc \\
        --compatibility BACKWARD_TRANSITIVE

`register` prints the schema id the registry answers. Registering the same schema twice answers
the same id, so the command can run on every cluster start. The registry's own error body goes to
standard error and the exit code is 1 on any answer that is not 2xx.
"""

import argparse
import json
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

CONTENT_TYPE = "application/vnd.schemaregistry.v1+json"
TIMEOUT_SECONDS = 30


class RegistryError(Exception):
    """The registry refused a request or could not be reached."""


def call(registry_url: str, method: str, path: str, body: dict[str, str]) -> dict[str, object]:
    url = registry_url.rstrip("/") + path
    if urllib.parse.urlsplit(url).scheme not in ("http", "https"):
        raise RegistryError(f"{registry_url} is not an http or https URL")
    request = urllib.request.Request(  # noqa: S310  # the scheme is checked just above
        url,
        data=json.dumps(body).encode(),
        method=method,
        headers={"Content-Type": CONTENT_TYPE, "Accept": CONTENT_TYPE},
    )
    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT_SECONDS) as response:  # noqa: S310  # same URL
            answer: dict[str, object] = json.load(response)
            return answer
    except urllib.error.HTTPError as refused:
        raise RegistryError(
            f"{method} {path} answered {refused.code}: {refused.read().decode(errors='replace')}"
        ) from refused
    except urllib.error.URLError as unreachable:
        raise RegistryError(f"{method} {url} failed: {unreachable.reason}") from unreachable


def register(registry_url: str, subject: str, schema_file: Path, compatibility: str | None) -> int:
    quoted = urllib.parse.quote(subject, safe="")
    if compatibility is not None:
        call(registry_url, "PUT", f"/config/{quoted}", {"compatibility": compatibility})
    answer = call(
        registry_url,
        "POST",
        f"/subjects/{quoted}/versions",
        {"schema": schema_file.read_text(encoding="utf-8")},
    )
    schema_id = answer.get("id")
    if not isinstance(schema_id, int):
        raise RegistryError(f"the registry's answer has no integer id: {answer}")
    return schema_id


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    commands = parser.add_subparsers(dest="command", required=True)
    register_parser = commands.add_parser(
        "register", help="set compatibility on a subject and register a schema file"
    )
    register_parser.add_argument("--registry-url", required=True)
    register_parser.add_argument("--subject", required=True)
    register_parser.add_argument("--schema-file", required=True, type=Path)
    register_parser.add_argument("--compatibility")
    return parser


def main(argv: list[str]) -> int:
    arguments = build_parser().parse_args(argv)
    try:
        schema_id = register(
            arguments.registry_url,
            arguments.subject,
            arguments.schema_file,
            arguments.compatibility,
        )
    except (RegistryError, OSError) as failure:
        print(failure, file=sys.stderr)
        return 1
    print(schema_id)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
