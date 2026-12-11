#!/usr/bin/env python3
"""Fail when a Python dependency is not pinned `name==version` or the Python floor drifts.

Looks at every pyproject.toml (dependencies, optional dependencies, dependency groups, uv dev
dependencies) and every PEP 723 `# /// script` block. Build-system requirements are not checked:
they are not part of the lock. Exit 0 when clean, 1 on any violation, 2 when fewer references
than --min-refs were found. Reads only the repository files named as arguments (gate.fish's
`repo_files` lists them).

The Python floor is stated once, as `target-version` under `[tool.ruff]` in the root
pyproject.toml. Every `requires-python` in the repository mirrors it, and this script is the
mirror: it derives `>=3.NN` from `py3NN` and fails on any other value.

Why this script stays although the gate also runs `uv lock --check` (tried 2026-12-09):
`uv lock --check` fails a `>=` specifier or a drifted `requires-python` only while the lock has
not been regenerated, and passes both once `uv lock` has run. It never reads a PEP 723 block (a
script is not in the lock) and passes a pyproject with dependencies and no `uv.lock` beside it.
Nothing else holds the `name==version` policy.
"""

import argparse
import io
import re
import sys
import tokenize
import tomllib
from dataclasses import dataclass, field
from pathlib import Path

NAME = r"[A-Za-z0-9](?:[A-Za-z0-9._-]*[A-Za-z0-9])?"
EXTRAS = r"(?:\s*\[[A-Za-z0-9._,\s-]*\])?"
VERSION = r"[0-9][A-Za-z0-9.!+_-]*"
MARKER = r"(?:\s*;.*)?"
PINNED = re.compile(rf"{NAME}{EXTRAS}\s*==\s*{VERSION}{MARKER}")
TARGET_VERSION = re.compile(r"py(?P<major>\d)(?P<minor>\d+)")
# The reference regular expression from PEP 723.
PEP723_BLOCK = re.compile(
    r"(?m)^# /// (?P<type>[a-zA-Z0-9-]+)$\s(?P<content>(^#(| .*)$\s)+)^# ///$"
)


@dataclass
class Floor:
    requires: str | None = None
    target: str | None = None
    error: str | None = None


@dataclass
class Scan:
    root: Path
    references: int = 0
    violations: list[str] = field(default_factory=list)
    _floor: Floor | None = None

    def record_violation(self, path: Path, reason: str) -> None:
        self.violations.append(f"{path.relative_to(self.root).as_posix()}: {reason}")

    def get_floor(self) -> Floor:
        if self._floor is None:
            self._floor = load_floor(self.root / "pyproject.toml")
        return self._floor

    def check_dependency(self, path: Path, dependency: str) -> None:
        self.references += 1
        if not PINNED.fullmatch(dependency.strip()):
            self.record_violation(path, f"{dependency} is not pinned as name==version")

    def check_requires_python(self, path: Path, requires: object) -> None:
        floor = self.get_floor()
        if floor.error is not None:
            self.record_violation(path, floor.error)
        elif requires is None:
            self.record_violation(path, "requires-python is missing")
        elif str(requires).replace(" ", "") != floor.requires:
            self.record_violation(
                path,
                f"requires-python {requires} differs from {floor.requires}"
                f" (pyproject.toml tool.ruff target-version {floor.target})",
            )


def load_floor(root_pyproject: Path) -> Floor:
    try:
        tool = tomllib.loads(root_pyproject.read_text(encoding="utf-8")).get("tool")
    except (OSError, tomllib.TOMLDecodeError) as error:
        return Floor(
            error=f"cannot read the root pyproject.toml, so the Python floor is unknown: {error}"
        )
    ruff = tool.get("ruff") if isinstance(tool, dict) else None
    target = ruff.get("target-version") if isinstance(ruff, dict) else None
    match = TARGET_VERSION.fullmatch(target) if isinstance(target, str) else None
    if match is None:
        return Floor(
            error=f"pyproject.toml tool.ruff target-version {target!r} is not of the form py3NN"
        )
    return Floor(requires=f">={match['major']}.{match['minor']}", target=target)


def is_locked_workspace_member(root: Path, directory: Path) -> bool:
    """A uv workspace member has no lock of its own: the root's uv.lock holds the workspace."""
    if not (root / "uv.lock").is_file():
        return False
    try:
        data = tomllib.loads((root / "pyproject.toml").read_text(encoding="utf-8"))
    except (OSError, UnicodeDecodeError, tomllib.TOMLDecodeError):
        return False
    tool = data.get("tool")
    uv = tool.get("uv") if isinstance(tool, dict) else None
    workspace = uv.get("workspace") if isinstance(uv, dict) else None
    patterns = extract_strings(workspace.get("members")) if isinstance(workspace, dict) else []
    return any(directory in set(root.glob(pattern)) for pattern in patterns)


def extract_strings(value: object) -> list[str]:
    """The string entries of a TOML list; tables such as `{include-group = ...}` are skipped."""
    return [entry for entry in value if isinstance(entry, str)] if isinstance(value, list) else []


def extract_dependencies(data: dict[str, object]) -> list[str]:
    project = data.get("project")
    project = project if isinstance(project, dict) else {}
    found = extract_strings(project.get("dependencies"))
    for table in (project.get("optional-dependencies"), data.get("dependency-groups")):
        if isinstance(table, dict):
            for entries in table.values():
                found += extract_strings(entries)
    tool = data.get("tool")
    uv = tool.get("uv") if isinstance(tool, dict) else None
    if isinstance(uv, dict):
        found += extract_strings(uv.get("dev-dependencies"))
    return found


def scan_pyproject(scan: Scan, path: Path) -> None:
    try:
        data = tomllib.loads(path.read_text(encoding="utf-8"))
    except (OSError, UnicodeDecodeError, tomllib.TOMLDecodeError) as error:
        scan.record_violation(path, f"cannot parse, so its dependencies are unchecked: {error}")
        return
    scan.references += 1
    dependencies = extract_dependencies(data)
    for dependency in dependencies:
        scan.check_dependency(path, dependency)
    project = data.get("project")
    if isinstance(project, dict):
        scan.check_requires_python(path, project.get("requires-python"))
    if dependencies and not (
        (path.parent / "uv.lock").is_file() or is_locked_workspace_member(scan.root, path.parent)
    ):
        scan.record_violation(path, "no uv.lock beside it")


def extract_comment_lines(text: str) -> str:
    """Blank every line that is not a column-0 comment, so string contents cannot form a block."""
    comments = {
        token.start[0]
        for token in tokenize.generate_tokens(io.StringIO(text).readline)
        if token.type == tokenize.COMMENT and token.start[1] == 0
    }
    return "\n".join(
        line if number in comments else "" for number, line in enumerate(text.splitlines(), 1)
    )


def scan_script(scan: Scan, path: Path) -> None:
    try:
        text = path.read_text(encoding="utf-8")
        if "/// script" not in text:
            return
        masked = extract_comment_lines(text)
    except (OSError, UnicodeDecodeError, tokenize.TokenError, SyntaxError) as error:
        scan.record_violation(path, f"cannot read, so a PEP 723 block would be unchecked: {error}")
        return
    for block in PEP723_BLOCK.finditer(masked):
        if block["type"] != "script":
            continue
        body = "".join(
            line[2:] if line.startswith("# ") else line[1:]
            for line in block["content"].splitlines(keepends=True)
        )
        try:
            data = tomllib.loads(body)
        except tomllib.TOMLDecodeError as error:
            scan.record_violation(path, f"PEP 723 block does not parse: {error}")
            continue
        scan.references += 1
        for dependency in extract_strings(data.get("dependencies")):
            scan.check_dependency(path, dependency)
        scan.check_requires_python(path, data.get("requires-python"))


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--root", type=Path, default=Path())
    parser.add_argument("--min-refs", type=int, default=1)
    parser.add_argument("paths", type=Path, nargs="*")
    arguments = parser.parse_args(argv)

    scan = Scan(arguments.root)
    for path in arguments.paths:
        if path.name == "pyproject.toml":
            scan_pyproject(scan, path)
        elif path.suffix == ".py":
            scan_script(scan, path)

    for violation in scan.violations:
        print(violation)
    print(f"checked {scan.references} references")
    if scan.violations:
        return 1
    return 2 if scan.references < arguments.min_refs else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
