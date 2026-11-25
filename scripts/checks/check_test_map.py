#!/usr/bin/env python3
"""Fail when a service module has neither a co-located test nor a test-map.json entry (VER-03).

Exit 0 when every module is covered, 1 on any violation, 2 when fewer modules than --min-modules
were found. A service directory that does not exist yet is skipped. Reads only repository files.

Modules: every `*.py` under `services/hfp-feed-ingest/hfp_feed_ingest/` except `__init__.py`,
`tests/` and `generated/`; every `*.java` under `services/console-server/src/main/java/` and
`services/live-processor/src/main/java/` except `package-info.java`. A Python module is covered by
`tests/test_<stem>.py` in its own directory, a Java class by `<Class>Test.java` or
`<Class>IT.java` on the mirrored path under `src/test/java`. Otherwise the module's path relative
to the service root must be a key of that service's `test-map.json`, naming one of five tiers.
"""

import argparse
import json
import sys
from collections.abc import Callable, Iterator
from functools import partial
from pathlib import Path

PYTHON_SERVICES = {"hfp-feed-ingest": "hfp_feed_ingest"}
JAVA_SERVICES = ("console-server", "live-processor")
TIERS = ("unit", "topology", "integration", "boundary", "end-to-end")
NOT_MODULE_DIRECTORIES = {"tests", "generated"}


def python_modules(service: Path, package: str) -> Iterator[Path]:
    for path in sorted((service / package).rglob("*.py")):
        relative_parts = path.relative_to(service / package).parts
        if path.name != "__init__.py" and not NOT_MODULE_DIRECTORIES.intersection(relative_parts):
            yield path


def has_python_test(module: Path) -> bool:
    return (module.parent / "tests" / f"test_{module.stem}.py").is_file()


def java_modules(service: Path) -> Iterator[Path]:
    for path in sorted((service / "src" / "main" / "java").rglob("*.java")):
        if path.name != "package-info.java":
            yield path


def has_java_test(service: Path, module: Path) -> bool:
    main = service / "src" / "main" / "java"
    mirrored = service / "src" / "test" / "java" / module.relative_to(main).parent
    return any((mirrored / f"{module.stem}{suffix}.java").is_file() for suffix in ("Test", "IT"))


def load_test_map(service: Path, violations: list[str]) -> dict[str, object]:
    path = service / "test-map.json"
    if not path.is_file():
        return {}
    label = f"{service.name}/test-map.json"
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, UnicodeDecodeError, json.JSONDecodeError) as error:
        violations.append(f"{label}: cannot parse: {error}")
        return {}
    if not isinstance(data, dict):
        violations.append(f"{label}: must be a JSON object of module path to tier")
        return {}
    return data


def check_service(
    service: Path,
    modules: list[Path],
    covered_by_test: Callable[[Path], bool],
    violations: list[str],
) -> None:
    test_map = load_test_map(service, violations)
    label = f"{service.name}/test-map.json"
    relative_modules = {module.relative_to(service).as_posix() for module in modules}
    for key, tier in test_map.items():
        if tier not in TIERS:
            violations.append(f"{label}: {key} has tier '{tier}', not one of {', '.join(TIERS)}")
        if key not in relative_modules:
            violations.append(f"{label}: {key} names no module")
    for module in modules:
        relative = module.relative_to(service).as_posix()
        if relative not in test_map and not covered_by_test(module):
            violations.append(
                f"{service.name}/{relative}: no co-located test and no test-map.json entry"
            )


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--root", type=Path, default=Path())
    parser.add_argument("--min-modules", type=int, default=1)
    arguments = parser.parse_args(argv)

    violations: list[str] = []
    checked = 0
    for name, package in PYTHON_SERVICES.items():
        service = arguments.root / "services" / name
        if service.is_dir():
            modules = list(python_modules(service, package))
            checked += len(modules)
            check_service(service, modules, has_python_test, violations)
    for name in JAVA_SERVICES:
        service = arguments.root / "services" / name
        if service.is_dir():
            modules = list(java_modules(service))
            checked += len(modules)
            check_service(service, modules, partial(has_java_test, service), violations)

    for violation in violations:
        print(violation)
    print(f"checked {checked} modules")
    if violations:
        return 1
    return 2 if checked < arguments.min_modules else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
