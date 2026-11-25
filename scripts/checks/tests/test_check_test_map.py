"""check_test_map.py exits 1 on a module with no test and no map entry, 2 on an empty scan."""

import json
from pathlib import Path

import pytest
from check_harness import RunCheck, WriteTree

SCRIPT = "check_test_map.py"
INGEST = "hfp-feed-ingest"
PACKAGE = f"{INGEST}/hfp_feed_ingest"
TIERS = ["unit", "topology", "integration", "boundary", "end-to-end"]


def map_json(entries: dict[str, str]) -> str:
    return json.dumps(entries)


def test_python_module_with_colocated_test_passes(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree
) -> None:
    write_tree(
        tmp_path / "services",
        {f"{PACKAGE}/normalize.py": "", f"{PACKAGE}/tests/test_normalize.py": ""},
    )

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 0, result.stdout
    assert "checked 1 modules" in result.stdout


def test_python_module_with_neither_test_nor_map_entry_fails(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree
) -> None:
    write_tree(tmp_path / "services", {f"{PACKAGE}/normalize.py": ""})

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 1
    assert f"{PACKAGE}/normalize.py: no co-located test and no test-map.json entry" in result.stdout


@pytest.mark.parametrize(
    "test_path",
    [
        # beside the module instead of in its tests/ folder
        f"{PACKAGE}/test_normalize.py",
        # a test of another module
        f"{PACKAGE}/tests/test_other.py",
        # the parent package's tests/ folder, not the module's own directory
        f"{PACKAGE}/tests/test_normalize.py",
    ],
)
def test_python_module_in_subpackage_needs_a_test_in_its_own_directory(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree, test_path: str
) -> None:
    write_tree(tmp_path / "services", {f"{PACKAGE}/parsing/normalize.py": "", test_path: ""})

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 1, result.stdout
    assert f"{PACKAGE}/parsing/normalize.py: no co-located test" in result.stdout


def test_python_module_in_subpackage_with_test_in_its_own_tests_folder_passes(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree
) -> None:
    write_tree(
        tmp_path / "services",
        {
            f"{PACKAGE}/parsing/feed_payload.py": "",
            f"{PACKAGE}/parsing/tests/test_feed_payload.py": "",
        },
    )

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 0, result.stdout


@pytest.mark.parametrize("tier", TIERS)
def test_map_entry_with_a_valid_tier_covers_a_module(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree, tier: str
) -> None:
    write_tree(
        tmp_path / "services",
        {
            f"{PACKAGE}/main.py": "",
            f"{INGEST}/test-map.json": map_json({"hfp_feed_ingest/main.py": tier}),
        },
    )

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 0, result.stdout


@pytest.mark.parametrize("tier", ["smoke", "Unit", "e2e", ""])
def test_map_entry_with_a_tier_outside_the_five_fails(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree, tier: str
) -> None:
    write_tree(
        tmp_path / "services",
        {
            f"{PACKAGE}/main.py": "",
            f"{INGEST}/test-map.json": map_json({"hfp_feed_ingest/main.py": tier}),
        },
    )

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 1, result.stdout
    assert f"{INGEST}/test-map.json: hfp_feed_ingest/main.py has tier '{tier}'" in result.stdout


def test_map_key_naming_a_module_that_no_longer_exists_fails(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree
) -> None:
    write_tree(
        tmp_path / "services",
        {
            f"{PACKAGE}/main.py": "",
            f"{PACKAGE}/tests/test_main.py": "",
            f"{INGEST}/test-map.json": map_json({"hfp_feed_ingest/gone.py": "unit"}),
        },
    )

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 1
    assert f"{INGEST}/test-map.json: hfp_feed_ingest/gone.py names no module" in result.stdout


@pytest.mark.parametrize("content", ["{not json", "[]", '"unit"'])
def test_unreadable_or_non_object_map_fails(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree, content: str
) -> None:
    write_tree(
        tmp_path / "services",
        {
            f"{PACKAGE}/main.py": "",
            f"{PACKAGE}/tests/test_main.py": "",
            f"{INGEST}/test-map.json": content,
        },
    )

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 1
    assert f"{INGEST}/test-map.json:" in result.stdout


@pytest.mark.parametrize(
    "exempt",
    [
        f"{PACKAGE}/__init__.py",
        f"{PACKAGE}/parsing/__init__.py",
        f"{PACKAGE}/generated/vehicle_position.py",
        f"{PACKAGE}/tests/helpers.py",
        f"{PACKAGE}/parsing/tests/fixtures.py",
    ],
)
def test_init_generated_and_test_files_are_not_modules(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree, exempt: str
) -> None:
    write_tree(
        tmp_path / "services",
        {exempt: "", f"{PACKAGE}/ok.py": "", f"{PACKAGE}/tests/test_ok.py": ""},
    )

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 0, result.stdout
    assert "checked 1 modules" in result.stdout


@pytest.mark.parametrize("service", ["console-server", "live-processor"])
@pytest.mark.parametrize("suffix", ["Test", "IT"])
def test_java_class_with_mirrored_test_passes(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree, service: str, suffix: str
) -> None:
    write_tree(
        tmp_path / "services",
        {
            f"{service}/src/main/java/a/b/Foo.java": "",
            f"{service}/src/test/java/a/b/Foo{suffix}.java": "",
            f"{service}/src/main/java/a/b/package-info.java": "",
        },
    )

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 0, result.stdout
    assert "checked 1 modules" in result.stdout


@pytest.mark.parametrize("service", ["console-server", "live-processor"])
@pytest.mark.parametrize(
    "test_path",
    [
        None,
        "src/test/java/a/FooTest.java",
        "src/test/java/a/b/BarTest.java",
        "src/test/java/a/b/FooTests.java",
        "src/main/java/a/b/FooTest.java",
    ],
)
def test_java_class_without_a_mirrored_test_fails(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree, service: str, test_path: str | None
) -> None:
    files = {f"{service}/src/main/java/a/b/Foo.java": ""}
    if test_path is not None:
        files[f"{service}/{test_path}"] = ""
    write_tree(tmp_path / "services", files)

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 1, result.stdout
    assert f"{service}/src/main/java/a/b/Foo.java: no co-located test" in result.stdout


def test_java_map_key_is_the_path_relative_to_the_service_root(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree
) -> None:
    write_tree(
        tmp_path / "services",
        {
            "live-processor/src/main/java/a/Topology.java": "",
            "live-processor/test-map.json": map_json({"src/main/java/a/Topology.java": "topology"}),
        },
    )

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 0, result.stdout


def test_a_service_directory_that_does_not_exist_is_skipped(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree
) -> None:
    write_tree(
        tmp_path / "services",
        {
            "console-server/src/main/java/a/Foo.java": "",
            "console-server/src/test/java/a/FooTest.java": "",
        },
    )

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 0, result.stdout


def test_empty_tree_exits_2_instead_of_passing(tmp_path: Path, run_check: RunCheck) -> None:
    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 2
    assert "checked 0 modules" in result.stdout


def test_service_directories_without_modules_exit_2(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree
) -> None:
    write_tree(
        tmp_path / "services",
        {f"{PACKAGE}/__init__.py": "", "console-server/src/main/java/.keep": ""},
    )

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 2


@pytest.mark.parametrize(("min_modules", "expected"), [("2", 0), ("3", 2)])
def test_min_modules_is_the_bound_and_one_past_it(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree, min_modules: str, expected: int
) -> None:
    write_tree(
        tmp_path / "services",
        {
            f"{PACKAGE}/a.py": "",
            f"{PACKAGE}/tests/test_a.py": "",
            f"{PACKAGE}/b.py": "",
            f"{PACKAGE}/tests/test_b.py": "",
        },
    )

    result = run_check(SCRIPT, "--root", str(tmp_path), "--min-modules", min_modules)

    assert result.returncode == expected, result.stdout
