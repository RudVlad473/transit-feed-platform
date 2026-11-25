"""Shared fixtures: build a fixture tree under tmp_path and run a check script as a subprocess."""

import subprocess
import sys
from collections.abc import Mapping
from pathlib import Path

import pytest
from check_harness import RunCheck, WriteTree

SCRIPTS_DIR = Path(__file__).resolve().parent.parent


@pytest.fixture
def run_check() -> RunCheck:
    def run(script: str, *args: str, stdin: str | None = None) -> subprocess.CompletedProcess[str]:
        path = SCRIPTS_DIR / script
        # A missing script must fail the test, not exit 2 and look like "scanned too little".
        assert path.is_file(), f"{script} does not exist"
        # The executable is this interpreter and the script is a repository file.
        return subprocess.run(  # noqa: S603
            [sys.executable, str(path), *args],
            input=stdin if stdin is not None else "",
            capture_output=True,
            text=True,
            check=False,
            timeout=60,
        )

    return run


@pytest.fixture
def write_tree() -> WriteTree:
    def write(root: Path, files: Mapping[str, str]) -> None:
        for relative, text in files.items():
            target = root / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(text, encoding="utf-8")

    return write
