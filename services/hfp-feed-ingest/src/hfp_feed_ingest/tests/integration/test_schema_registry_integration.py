"""The recorded subjects on a fresh registry, seeded from the schemas at `SCHEMA_BASELINE_REF`.

A working-tree schema that breaks its baseline is refused by the registry, so the `registry_url`
fixture, which registers every subject, errors.
"""

import json
import subprocess
from pathlib import Path

import pytest

from transit_testing.containers import RegistryCommand, run_schema_registry


def test_registering_every_subject_again_answers_the_same_ids(registry_url: str) -> None:
    # The cluster start runs register-all on every start.
    first = run_schema_registry(RegistryCommand.REGISTER_ALL, registry_url)
    assert first

    second = run_schema_registry(RegistryCommand.REGISTER_ALL, registry_url)

    assert second == first


def test_every_subject_has_its_recorded_compatibility_mode(registry_url: str) -> None:
    report = run_schema_registry(RegistryCommand.CHECK_COMPAT, registry_url)

    assert report.startswith("ok ")


def _record(fields: list[dict[str, str]]) -> str:
    return json.dumps({"type": "record", "name": "Refused", "fields": fields})


def _git(repo: Path, *arguments: str) -> None:
    identity = ["-c", "user.name=test", "-c", "user.email=test@example.invalid"]
    subprocess.run(  # noqa: S603  # git, with arguments this module builds
        ["git", "-C", str(repo), *identity, "-c", "commit.gpgsign=false", *arguments],  # noqa: S607  # git is found on PATH
        check=True,
        capture_output=True,
    )


def test_a_schema_that_breaks_its_baseline_is_refused(
    registry_url: str,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    capfd: pytest.CaptureFixture[str],
) -> None:
    # A git hook exports these, and they would point the git below at this repository; a CI
    # baseline ref names a commit the temporary one does not have.
    for variable in ("GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "SCHEMA_BASELINE_REF"):
        monkeypatch.delenv(variable, raising=False)
    contracts = tmp_path / "contracts"
    contracts.mkdir()
    subject = {"name": "refused-value", "schema": "contracts/refused.avsc", "register_in_phase": 1}
    (contracts / "event-log.json").write_text(
        json.dumps({"compatibility_default": "BACKWARD", "subjects": [subject]})
    )
    schema = contracts / "refused.avsc"
    schema.write_text(_record([{"name": "id", "type": "string"}]))
    _git(tmp_path, "init", "--quiet")
    _git(tmp_path, "add", "contracts")
    _git(tmp_path, "commit", "--quiet", "--message", "baseline")
    # A new field without a default cannot read what the baseline wrote.
    schema.write_text(
        _record([{"name": "id", "type": "string"}, {"name": "added", "type": "string"}])
    )

    with pytest.raises(subprocess.CalledProcessError):
        run_schema_registry(RegistryCommand.REGISTER_ALL, registry_url, repo_root=tmp_path)

    assert "answered 409" in capfd.readouterr().err
