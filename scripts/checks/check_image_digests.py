#!/usr/bin/env python3
"""Fail when a container image reference in the repository has no @sha256 digest.

Exit 0 when every reference is digest-pinned, 1 on any violation, 2 when fewer references than
--min-refs were found (a scan that found nothing proves nothing). Reads only the repository files
named as arguments (gate.fish's `repo_files` lists them).

A reference the script cannot resolve to one literal (a `FROM ${BASE}`, a Testcontainers call
with a variable) is a violation, not a pass: the gate cannot see through it.

Only images this repository builds are exempt (their base images are checked in the Dockerfile):
in a YAML container whose `imagePullPolicy` is `Never`, as a Testcontainers literal that an
integration test runs, or as an untagged `localhost:5111/<name>` in the `build.artifacts` list of
a file named `skaffold.yaml`, which Skaffold itself builds and tags.

Why this script stays whole (ast-grep 0.45.3, the pinned tool that reads code by structure,
tried 2026-12-09): ast-grep holds the YAML `image:` key, the `skaffold.yaml` exemption and the
Java and Python literals, but it has no Dockerfile grammar (`dockerfile is not supported!`,
exit 2), cannot match the `_IMAGE`/`_IMAGES` block-scalar lines of the Strimzi operator (a
per-line rule needs a negative lookahead, which its regex engine refuses), and has no
found-nothing guard or unparsable-file report. hadolint, also pinned, has no digest rule. A
check split between ast-grep rules and this script is two places to read for one rule.
"""

import argparse
import ast
import re
import sys
from collections.abc import Callable, Iterator
from dataclasses import dataclass, field
from pathlib import Path

import yaml

DIGEST_SUFFIX = re.compile(r"@sha256:[0-9a-f]{64}$")
SKAFFOLD_REGISTRY = "localhost:5111/"
FIRST_PARTY_TESTCONTAINERS = frozenset(
    {"mosquitto:dev", "refinement-processor:dev", "console-server:dev"}
)
UNTAGGED_NAME = re.compile(r"(?P<name>[^:@/]+)(?::[^@/]+)?")
JAVA_PARSE = re.compile(
    r"DockerImageName\s*\.\s*parse\s*\(\s*(?:\"(?P<literal>[^\"\\]*)\"\s*[,)])?"
)
STR_TAG = "tag:yaml.org,2002:str"


@dataclass
class Scan:
    root: Path
    references: int = 0
    violations: list[str] = field(default_factory=list)
    # The images this repository builds are the services with a Dockerfile, the list that
    # build_images.fish builds from. A root with no `services/` yields none, so every first-party
    # reference is then reported, never passed.
    first_party_images: frozenset[str] = field(init=False)

    def __post_init__(self) -> None:
        self.first_party_images = frozenset(
            dockerfile.parent.name for dockerfile in (self.root / "services").glob("*/Dockerfile")
        )

    def is_skaffold_artifact_image(self, image: str) -> bool:
        return (
            image.startswith(SKAFFOLD_REGISTRY)
            and image.removeprefix(SKAFFOLD_REGISTRY) in self.first_party_images
        )

    def record_violation(self, path: Path, line: int, reason: str) -> None:
        self.violations.append(f"{path.relative_to(self.root).as_posix()}:{line}: {reason}")

    def check(self, path: Path, line: int, reference: str, *, allowed_first_party: bool) -> None:
        self.references += 1
        if DIGEST_SUFFIX.search(reference) or allowed_first_party:
            return
        self.record_violation(path, line, f"{reference} has no @sha256 digest")

    def record_unverifiable(self, path: Path, line: int, what: str) -> None:
        self.references += 1
        self.record_violation(
            path, line, f"{what} cannot be verified; use one literal reference with a digest"
        )


def extract_first_party_name(reference: str) -> str | None:
    match = UNTAGGED_NAME.fullmatch(reference)
    return match["name"] if match else None


def scan_dockerfile(scan: Scan, path: Path, text: str) -> None:
    stage_aliases: set[str] = set()
    pending = ""
    start_line = 0
    for number, raw in enumerate(text.splitlines(), start=1):
        stripped = raw.strip()
        if not pending and (not stripped or stripped.startswith("#")):
            continue
        if not pending:
            start_line = number
        if stripped.endswith("\\"):
            pending += stripped[:-1] + " "
            continue
        logical, pending = pending + stripped, ""
        words = logical.split()
        if words[0].upper() != "FROM":
            continue
        operands = [word for word in words[1:] if not word.startswith("--")]
        if not operands:
            continue
        image = operands[0]
        if image.lower() == "scratch" or image.lower() in stage_aliases:
            scan.references += 1
        elif "$" in image:
            scan.record_unverifiable(path, start_line, image)
        else:
            scan.check(path, start_line, image, allowed_first_party=False)
        if len(operands) >= 3 and operands[1].upper() == "AS":
            stage_aliases.add(operands[2].lower())


def get_scalar_text(node: yaml.Node | None) -> str | None:
    if isinstance(node, yaml.ScalarNode) and node.tag == STR_TAG:
        return str(node.value)
    return None


def get_mapping_fields(node: yaml.Node | None) -> dict[str | None, yaml.Node]:
    if isinstance(node, yaml.MappingNode):
        return {get_scalar_text(key): value for key, value in node.value}
    return {}


def select_skaffold_artifacts(document: yaml.Node) -> list[yaml.Node]:
    artifacts = get_mapping_fields(get_mapping_fields(document).get("build")).get("artifacts")
    return artifacts.value if isinstance(artifacts, yaml.SequenceNode) else []


def scan_yaml_container(
    scan: Scan, path: Path, mapping: yaml.MappingNode, *, is_artifact: bool
) -> None:
    fields = get_mapping_fields(mapping)
    image = get_scalar_text(fields.get("image"))
    if image is not None and (node := fields["image"]) is not None:
        policy = get_scalar_text(fields.get("imagePullPolicy"))
        exempt = extract_first_party_name(image) in scan.first_party_images and policy == "Never"
        exempt = exempt or (is_artifact and scan.is_skaffold_artifact_image(image))
        scan.check(path, node.start_mark.line + 1, image, allowed_first_party=exempt)
    name = get_scalar_text(fields.get("name"))
    value_node = fields.get("value")
    value = get_scalar_text(value_node)
    if name is not None and name.endswith(("_IMAGE", "_IMAGES")) and value and value_node:
        # A block scalar's content starts on the line after its `|` header.
        first_line = value_node.start_mark.line + (2 if value_node.style in ("|", ">") else 1)
        for offset, entry in enumerate(value.split("\n")):
            if entry.strip():
                reference = entry.split("=", 1)[1] if "=" in entry else entry
                scan.check(path, first_line + offset, reference.strip(), allowed_first_party=False)


def scan_yaml_node(scan: Scan, path: Path, node: yaml.Node, artifacts: list[yaml.Node]) -> None:
    if isinstance(node, yaml.MappingNode):
        scan_yaml_container(scan, path, node, is_artifact=node in artifacts)
        for _, value in node.value:
            scan_yaml_node(scan, path, value, artifacts)
    elif isinstance(node, yaml.SequenceNode):
        for item in node.value:
            scan_yaml_node(scan, path, item, artifacts)


def scan_yaml(
    scan: Scan,
    path: Path,
    text: str,
    artifacts_of: Callable[[yaml.Node], list[yaml.Node]] = lambda _: [],
) -> None:
    try:
        for document in yaml.compose_all(text):
            if document is not None:
                scan_yaml_node(scan, path, document, artifacts_of(document))
    except yaml.YAMLError as error:
        scan.record_violation(
            path, 1, f"cannot parse YAML, so its image references are unchecked: {error}"
        )


def scan_skaffold(scan: Scan, path: Path, text: str) -> None:
    scan_yaml(scan, path, text, select_skaffold_artifacts)


def scan_jvm_source(scan: Scan, path: Path, text: str) -> None:
    for match in JAVA_PARSE.finditer(text):
        line = text.count("\n", 0, match.start()) + 1
        literal = match["literal"]
        if literal is None:
            scan.record_unverifiable(path, line, "DockerImageName.parse argument")
        else:
            scan.check(
                path, line, literal, allowed_first_party=literal in FIRST_PARTY_TESTCONTAINERS
            )


def select_docker_container_calls(tree: ast.AST) -> Iterator[ast.Call]:
    for node in ast.walk(tree):
        if isinstance(node, ast.Call):
            func = node.func
            name = func.id if isinstance(func, ast.Name) else getattr(func, "attr", None)
            if name == "DockerContainer":
                yield node


def scan_python_source(scan: Scan, path: Path, text: str) -> None:
    try:
        tree = ast.parse(text)
    except (SyntaxError, ValueError) as error:
        scan.record_violation(
            path, 1, f"cannot parse Python, so its image references are unchecked: {error}"
        )
        return
    for call in select_docker_container_calls(tree):
        argument = call.args[0] if call.args else None
        if isinstance(argument, ast.Constant) and isinstance(argument.value, str):
            literal = argument.value
            allowed = literal in FIRST_PARTY_TESTCONTAINERS
            scan.check(path, call.lineno, literal, allowed_first_party=allowed)
        else:
            scan.record_unverifiable(path, call.lineno, "DockerContainer argument")


def select_scanner(path: Path) -> Callable[[Scan, Path, str], None] | None:
    name = path.name
    if name == "Dockerfile" or name.startswith("Dockerfile.") or name.endswith(".Dockerfile"):
        return scan_dockerfile
    if name == "skaffold.yaml":
        return scan_skaffold
    return {
        ".yaml": scan_yaml,
        ".yml": scan_yaml,
        ".java": scan_jvm_source,
        ".kt": scan_jvm_source,
        ".kts": scan_jvm_source,
        ".py": scan_python_source,
    }.get(path.suffix)


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--root", type=Path, default=Path())
    parser.add_argument("--min-refs", type=int, default=1)
    parser.add_argument("paths", type=Path, nargs="*")
    arguments = parser.parse_args(argv)

    scan = Scan(arguments.root)
    for path in arguments.paths:
        scanner = select_scanner(path)
        if scanner is None:
            continue
        try:
            text = path.read_text(encoding="utf-8")
        except (OSError, UnicodeDecodeError) as error:
            scan.record_violation(
                path, 1, f"cannot read, so its image references are unchecked: {error}"
            )
            continue
        scanner(scan, path, text)

    for violation in scan.violations:
        print(violation)
    print(f"checked {scan.references} references")
    if scan.violations:
        return 1
    return 2 if scan.references < arguments.min_refs else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
