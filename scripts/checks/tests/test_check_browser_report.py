"""check_browser_report.fish exits 1 on a named browser test that did not run and pass."""

import shutil
import subprocess
from pathlib import Path

import pytest

SCRIPT = Path(__file__).resolve().parent.parent / "check_browser_report.fish"


def check(report: Path, *titles: str) -> subprocess.CompletedProcess[str]:
    fish = shutil.which("fish")
    assert fish is not None, "fish is not on PATH"
    assert SCRIPT.is_file(), f"{SCRIPT.name} does not exist"
    # The executable is the installed fish and the script is a repository file.
    return subprocess.run(  # noqa: S603
        [fish, "--no-config", str(SCRIPT), str(report), *titles],
        capture_output=True,
        text=True,
        check=False,
        timeout=60,
    )


def write_report(directory: Path, text: str) -> Path:
    report = directory / "report.json"
    report.write_text(text, encoding="utf-8")
    return report


def test_every_named_title_expected_passes(tmp_path: Path) -> None:
    report = write_report(
        tmp_path,
        """{"suites": [{"title": "feed.spec.ts", "specs": [
            {"title": "@emulator a burst", "tests": [{"status": "expected"}]},
            {"title": "@emulator a quiet minute", "tests": [{"status": "expected"}]}
        ]}]}""",
    )

    result = check(report, "@emulator a burst", "@emulator a quiet minute")

    assert result.returncode == 0, result.stderr
    assert result.stdout.splitlines() == [
        "expected: @emulator a burst",
        "expected: @emulator a quiet minute",
    ]


@pytest.mark.parametrize("status", ["skipped", "unexpected"])
def test_a_named_title_that_did_not_pass_fails(tmp_path: Path, status: str) -> None:
    report = write_report(
        tmp_path,
        """{"suites": [{"title": "feed.spec.ts", "specs": [
            {"title": "@emulator a burst", "tests": [{"status": "STATUS"}]}
        ]}]}""".replace("STATUS", status),
    )

    result = check(report, "@emulator a burst")

    assert result.returncode == 1, result.stderr
    assert result.stdout.splitlines() == [f"{status}: @emulator a burst"]


def test_a_named_title_that_is_absent_fails(tmp_path: Path) -> None:
    report = write_report(
        tmp_path,
        """{"suites": [{"title": "feed.spec.ts", "specs": [
            {"title": "@emulator a burst", "tests": [{"status": "expected"}]}
        ]}]}""",
    )

    result = check(report, "@emulator a burst", "@emulator a quiet minute")

    assert result.returncode == 1, result.stderr
    assert "absent: @emulator a quiet minute" in result.stdout.splitlines()


def test_a_named_title_that_only_begins_a_reported_one_fails(tmp_path: Path) -> None:
    report = write_report(
        tmp_path,
        """{"suites": [{"title": "feed.spec.ts", "specs": [
            {"title": "@emulator a burst keeps one copy", "tests": [{"status": "expected"}]}
        ]}]}""",
    )

    result = check(report, "@emulator a burst")

    assert result.returncode == 1, result.stderr
    assert result.stdout.splitlines() == ["absent: @emulator a burst"]


def test_titles_are_found_in_any_order_and_in_nested_suites(tmp_path: Path) -> None:
    report = write_report(
        tmp_path,
        """{"suites": [
            {"title": "b.spec.ts", "specs": [], "suites": [
                {"title": "outer", "specs": [], "suites": [{"title": "inner", "specs": [
                    {"title": "@emulator a quiet minute", "tests": [{"status": "expected"}]}
                ]}]}
            ]},
            {"title": "a.spec.ts", "specs": [
                {"title": "@emulator a burst", "tests": [{"status": "expected"}]}
            ]}
        ]}""",
    )

    result = check(report, "@emulator a burst", "@emulator a quiet minute")

    assert result.returncode == 0, result.stderr
    assert result.stdout.splitlines() == [
        "expected: @emulator a burst",
        "expected: @emulator a quiet minute",
    ]


def test_a_report_with_no_test_is_nothing_to_check(tmp_path: Path) -> None:
    report = write_report(tmp_path, """{"suites": []}""")

    result = check(report, "@emulator a burst")

    assert result.returncode == 2, result.stderr
    assert "holds no test" in result.stderr


def test_a_missing_report_is_nothing_to_check(tmp_path: Path) -> None:
    result = check(tmp_path / "report.json", "@emulator a burst")

    assert result.returncode == 2, result.stderr
    assert "no report at" in result.stderr


def test_a_report_that_is_not_json_is_nothing_to_check(tmp_path: Path) -> None:
    report = write_report(tmp_path, "Error: No tests found")

    result = check(report, "@emulator a burst")

    assert result.returncode == 2, result.stderr
    assert "is not a JSON report" in result.stderr
