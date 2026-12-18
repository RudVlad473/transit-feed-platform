#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.13"
# dependencies = []
# ///
"""Manage subjects of a Confluent Schema Registry.

`register` sets a subject's compatibility (when given) and registers a schema file, then prints the
schema id. `register-all` does that for every subject `contracts/event-log.json` records with a
`register_in_phase` in REGISTERED_PHASES, each with its own `compatibility` or the record's
`compatibility_default`, and prints `<subject> <id>` per subject. Registering the same schema
twice answers the same id, so both can run on every cluster start. `check-compat` exits 1 unless
each of those subjects has its own compatibility mode equal to the recorded one (a subject on the
registry's global default fails) and the working-tree schema is compatible with the latest
registered version, as the registry's compatibility endpoint answers it.

A registry with no version of a subject is first given the schema as it is at a git ref (the
baseline), so a fresh registry still compares a change against something. The ref is
`--baseline-ref`, else the environment variable `SCHEMA_BASELINE_REF` (CI sets the pull request's
merge base), else `HEAD`; a schema file absent from that commit has no baseline.

`--no-baseline` seeds nothing and runs no git. It is for a registry that keeps its subjects on a
persistent claim, registered from an image that holds no repository (prod's Job
`schema-registration`): there the first registration is the baseline, and the registry itself
compares each later release with the latest version it holds.

The registry's own error body goes to standard error and the exit code is 1 on any answer that is
not 2xx.

Why this script stays (2026-12-09; the Gradle plugin
`com.github.imflog.kafka-schema-registry-gradle-plugin` 2.7.0 read from its README on the default
branch, not at 2.7.0, and not run): the plugin registers a schema file from a local path, sets a
subject's compatibility level and tests local schemas against the registry's stored ones, which
is what `register` and the registry calls of `check-compat` do. It does not cover the subject
list, which comes from `contracts/event-log.json` (the plugin takes a Groovy or Kotlin list, so
the JSON would be read in the Gradle script or the list repeated); the read-back that each
subject's own mode equals the record, which no plugin task does; or seeding an empty registry
with the schema at a git ref (`SCHEMA_BASELINE_REF`), which the README does not mention. Those
would stay in a script, so the plugin would replace only the HTTP calls. It is published on the
Gradle Plugin Portal with `.md5` and `.sha1` files and no signature, and this repository locks
dependencies (`gradle.lockfile`) without Gradle dependency verification, so a pinned checksum
would mean adopting a mechanism it does not use.
"""

import argparse
import json
import os
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from enum import StrEnum
from pathlib import Path
from typing import Any


class Command(StrEnum):
    """The subcommands of this script; each value is what the command line spells."""

    REGISTER = "register"
    REGISTER_ALL = "register-all"
    CHECK_COMPAT = "check-compat"


@dataclass(frozen=True)
class Baseline:
    """Where the baseline schema comes from: an environment variable, else a default git ref."""

    ref_variable: str
    default_ref: str


CONTENT_TYPE = "application/vnd.schemaregistry.v1+json"
TIMEOUT_SECONDS = 30
REGISTERED_PHASES = frozenset({1, 3, 4})
BASELINE = Baseline(ref_variable="SCHEMA_BASELINE_REF", default_ref="HEAD")


class RegistryError(Exception):
    """The registry refused a request or could not be reached."""

    def __init__(self, message: str, status: int | None = None) -> None:
        super().__init__(message)
        self.status = status


@dataclass(frozen=True)
class Subject:
    name: str
    compatibility: str
    schema_path: str
    schema_file: Path


def call(registry_url: str, method: str, path: str, body: dict[str, str] | None = None) -> Any:
    """The registry's JSON answer: an object, or a list for a subject's versions."""
    url = registry_url.rstrip("/") + path
    if urllib.parse.urlsplit(url).scheme not in ("http", "https"):
        raise RegistryError(f"{registry_url} is not an http or https URL")
    request = urllib.request.Request(  # noqa: S310  # the scheme is checked just above
        url,
        data=None if body is None else json.dumps(body).encode(),
        method=method,
        headers={"Content-Type": CONTENT_TYPE, "Accept": CONTENT_TYPE},
    )
    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT_SECONDS) as response:  # noqa: S310  # same URL
            return json.load(response)
    except urllib.error.HTTPError as refused:
        raise RegistryError(
            f"{method} {path} answered {refused.code}: {refused.read().decode(errors='replace')}",
            status=refused.code,
        ) from refused
    except urllib.error.URLError as unreachable:
        raise RegistryError(f"{method} {url} failed: {unreachable.reason}") from unreachable


def quoted(subject: str) -> str:
    return urllib.parse.quote(subject, safe="")


def post_schema(registry_url: str, subject: str, schema: str) -> int:
    answer = call(registry_url, "POST", f"/subjects/{quoted(subject)}/versions", {"schema": schema})
    schema_id = answer.get("id")
    if not isinstance(schema_id, int):
        raise RegistryError(f"the registry's answer has no integer id: {answer}")
    return schema_id


def register(registry_url: str, subject: str, schema_file: Path, compatibility: str | None) -> int:
    if compatibility is not None:
        call(registry_url, "PUT", f"/config/{quoted(subject)}", {"compatibility": compatibility})
    return post_schema(registry_url, subject, schema_file.read_text(encoding="utf-8"))


def subjects_to_register(event_log: Path, repo_root: Path) -> list[Subject]:
    record = json.loads(event_log.read_text(encoding="utf-8"))
    phases = ", ".join(str(phase) for phase in sorted(REGISTERED_PHASES))
    subjects = []
    for entry in record.get("subjects") or []:
        if entry.get("register_in_phase") not in REGISTERED_PHASES:
            continue
        compatibility = entry.get("compatibility") or record.get("compatibility_default")
        if not compatibility:
            raise RegistryError(f"{event_log}: subject {entry.get('name')} has no compatibility")
        if not (entry.get("name") and entry.get("schema")):
            raise RegistryError(
                f"{event_log}: a subject registered in phase {phases} lacks its name or schema: "
                f"{entry}"
            )
        subjects.append(
            Subject(entry["name"], compatibility, entry["schema"], repo_root / entry["schema"])
        )
    if not subjects:
        raise RegistryError(f"{event_log} records no subject for phase {phases}")
    return subjects


def git(repo_root: Path, *arguments: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(  # noqa: S603  # git, with arguments this module builds
        ["git", "-C", str(repo_root), *arguments],  # noqa: S607  # git is found on PATH
        capture_output=True,
        text=True,
        check=False,
        timeout=TIMEOUT_SECONDS,
    )


def schema_at_ref(repo_root: Path, ref: str, schema_path: str) -> str | None:
    """The schema as committed at `ref`, or None when that commit has no such file."""
    if git(repo_root, "rev-parse", "--verify", "--quiet", f"{ref}^{{commit}}").returncode != 0:
        raise RegistryError(f"baseline ref {ref} does not name a commit in {repo_root}")
    location = f"{ref}:{schema_path}"
    if git(repo_root, "cat-file", "-e", location).returncode != 0:
        return None
    shown = git(repo_root, "show", location)
    if shown.returncode != 0:
        raise RegistryError(f"git show {location} failed: {shown.stderr.strip()}")
    return shown.stdout


def has_versions(registry_url: str, subject: str) -> bool:
    try:
        return bool(call(registry_url, "GET", f"/subjects/{quoted(subject)}/versions"))
    except RegistryError as refused:
        if refused.status == 404:
            return False
        raise


def seed_baseline(registry_url: str, subject: Subject, ref: str, repo_root: Path) -> bool:
    """Register the schema as of `ref` under a subject that has no version yet."""
    if has_versions(registry_url, subject.name):
        return False
    baseline = schema_at_ref(repo_root, ref, subject.schema_path)
    if baseline is None:
        return False
    post_schema(registry_url, subject.name, baseline)
    return True


def register_all(
    registry_url: str, subjects: list[Subject], ref: str | None, repo_root: Path
) -> dict[str, int]:
    """Register every subject, after its baseline at `ref` unless that is None."""
    ids = {}
    for subject in subjects:
        call(
            registry_url,
            "PUT",
            f"/config/{quoted(subject.name)}",
            {"compatibility": subject.compatibility},
        )
        # Seeded after the mode is set and before the working-tree schema, so that the registry
        # itself refuses a working-tree schema that breaks the baseline on a fresh registry too.
        if ref is not None:
            seed_baseline(registry_url, subject, ref, repo_root)
        ids[subject.name] = post_schema(
            registry_url, subject.name, subject.schema_file.read_text(encoding="utf-8")
        )
    return ids


def subject_level_mode(registry_url: str, subject: Subject) -> str | None:
    """The mode set on the subject itself, None when it has only the registry's global default."""
    try:
        answer = call(registry_url, "GET", f"/config/{quoted(subject.name)}?defaultToGlobal=false")
    except RegistryError as refused:
        if refused.status == 404:
            return None
        raise
    return answer.get("compatibilityLevel")


def check_subject(
    registry_url: str, subject: Subject, ref: str | None, repo_root: Path
) -> str | None:
    """None when the subject passes, else the reason it fails."""
    mode = subject_level_mode(registry_url, subject)
    if mode is None:
        return "no compatibility mode of its own, so it is on the registry's global default"
    if mode != subject.compatibility:
        return f"compatibility is {mode}, the record says {subject.compatibility}"
    if ref is not None:
        seed_baseline(registry_url, subject, ref, repo_root)
    try:
        answer = call(
            registry_url,
            "POST",
            f"/compatibility/subjects/{quoted(subject.name)}/versions/latest?verbose=true",
            {"schema": subject.schema_file.read_text(encoding="utf-8")},
        )
    except RegistryError as refused:
        if refused.status == 404:
            return "no version registered to compare the working-tree schema with"
        raise
    if answer.get("is_compatible") is not True:
        # The registry also echoes the whole old schema (`oldSchema`); the reason is in the rest.
        reasons = "; ".join(
            str(message)
            for message in answer.get("messages") or []
            if not str(message).startswith("{oldSchema:")
        )
        return f"the working-tree schema is not {mode}-compatible: {reasons or answer}"
    return None


def check_compat(
    registry_url: str, subjects: list[Subject], ref: str | None, repo_root: Path
) -> int:
    failed = 0
    for subject in subjects:
        reason = check_subject(registry_url, subject, ref, repo_root)
        if reason is None:
            print(f"ok {subject.name}: {subject.compatibility}, compatible")
        else:
            failed += 1
            print(f"FAIL {subject.name}: {reason}", file=sys.stderr)
    return 1 if failed else 0


def add_registry_options(parser: argparse.ArgumentParser) -> None:
    parser.add_argument("--registry-url", required=True)
    parser.add_argument("--event-log", type=Path, default=Path("contracts/event-log.json"))
    parser.add_argument("--repo-root", type=Path, default=Path())
    baseline = parser.add_mutually_exclusive_group()
    baseline.add_argument(
        "--baseline-ref",
        help=f"git ref of the baseline schema; default ${BASELINE.ref_variable}, else HEAD",
    )
    baseline.add_argument(
        "--no-baseline",
        action="store_true",
        help="seed no baseline and run no git, for a registry that keeps its subjects",
    )


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    commands = parser.add_subparsers(dest="command", required=True)
    register_parser = commands.add_parser(
        Command.REGISTER, help="set compatibility on a subject and register a schema file"
    )
    register_parser.add_argument("--registry-url", required=True)
    register_parser.add_argument("--subject", required=True)
    register_parser.add_argument("--schema-file", required=True, type=Path)
    register_parser.add_argument("--compatibility")
    add_registry_options(
        commands.add_parser(Command.REGISTER_ALL, help="register every subject of phase 1, 3 or 4")
    )
    add_registry_options(
        commands.add_parser(
            Command.CHECK_COMPAT,
            help="fail unless each phase 1, 3 or 4 subject has its own mode and is compatible",
        )
    )
    return parser


def main(argv: list[str]) -> int:
    arguments = build_parser().parse_args(argv)
    try:
        if arguments.command == Command.REGISTER:
            print(
                register(
                    arguments.registry_url,
                    arguments.subject,
                    arguments.schema_file,
                    arguments.compatibility,
                )
            )
            return 0
        subjects = subjects_to_register(arguments.event_log, arguments.repo_root)
        ref = None
        if not arguments.no_baseline:
            ref = (
                arguments.baseline_ref
                or os.environ.get(BASELINE.ref_variable)
                or BASELINE.default_ref
            )
        if arguments.command == Command.REGISTER_ALL:
            ids = register_all(arguments.registry_url, subjects, ref, arguments.repo_root)
            for name, schema_id in ids.items():
                print(f"{name} {schema_id}")
            return 0
        return check_compat(arguments.registry_url, subjects, ref, arguments.repo_root)
    except (RegistryError, OSError, json.JSONDecodeError) as failure:
        print(failure, file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
