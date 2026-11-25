"""check_python_pins.py exits 1 on an unpinned dependency, 2 on an empty scan, 0 when clean."""

from pathlib import Path

import pytest
from check_harness import RunCheck, WriteTree

SCRIPT = "check_python_pins.py"
RUFF = (
    '[project]\nname = "root"\nversion = "0"\nrequires-python = ">=3.13"\n'
    '[tool.ruff]\ntarget-version = "py313"\n'
)


def pyproject(dependencies: str = "", extra: str = "", requires: str = ">=3.13") -> str:
    return (
        f'[project]\nname = "svc"\nversion = "0"\nrequires-python = "{requires}"\n'
        f"dependencies = [{dependencies}]\n{extra}"
    )


def project_tree(**overrides: str) -> dict[str, str]:
    files = {
        "pyproject.toml": RUFF,
        "svc/pyproject.toml": pyproject('"pydantic==2.1.0"'),
        "svc/uv.lock": "",
    }
    files.update(overrides)
    return files


def pep723(dependencies: str, requires: str = ">=3.13") -> str:
    return (
        "# /// script\n"
        f'# requires-python = "{requires}"\n'
        f"# dependencies = [{dependencies}]\n"
        "# ///\nprint(1)\n"
    )


@pytest.mark.parametrize(
    "dependency",
    [
        "pydantic>=2",
        "pydantic==2.*",
        "pydantic~=2.1",
        "pydantic",
        "pydantic<3",
        "pydantic==2.1.0,!=2.1.1",
        "pydantic===2.1.0",
        "pydantic @ https://example.invalid/pydantic-2.1.0.whl",
        "confluent-kafka[avro]>=2.0.0",
    ],
)
def test_unpinned_project_dependency_fails(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree, dependency: str
) -> None:
    write_tree(tmp_path, project_tree(**{"svc/pyproject.toml": pyproject(f'"{dependency}"')}))

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 1, result.stdout
    assert f"svc/pyproject.toml: {dependency}" in result.stdout


@pytest.mark.parametrize(
    "dependency",
    [
        "pydantic==2.1.0",
        "confluent-kafka[avro]==2.0.0",
        "pkg[a,b]==1.0.post1",
        "pkg==1!2.0+local.1",
        'pkg==1.0; python_version < "3.14"',
    ],
)
def test_exactly_pinned_dependency_passes(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree, dependency: str
) -> None:
    write_tree(tmp_path, project_tree(**{"svc/pyproject.toml": pyproject(f"'{dependency}'")}))

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 0, result.stdout
    assert "checked 3 references" in result.stdout


def test_dependency_group_entry_is_checked_like_a_dependency(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree
) -> None:
    extra = '[dependency-groups]\ndev = ["pytest==9.2.0", {include-group = "x"}, "mypy>=1"]\n'
    write_tree(tmp_path, project_tree(**{"svc/pyproject.toml": pyproject('"a==1"', extra)}))

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 1
    assert "svc/pyproject.toml: mypy>=1" in result.stdout
    assert "pytest==9.2.0" not in result.stdout


def test_optional_dependency_entry_is_checked_like_a_dependency(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree
) -> None:
    extra = '[project.optional-dependencies]\nspark = ["pyspark>=4"]\n'
    write_tree(tmp_path, project_tree(**{"svc/pyproject.toml": pyproject('"a==1"', extra)}))

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 1
    assert "pyspark>=4" in result.stdout


def test_pep723_unpinned_dependency_fails(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree
) -> None:
    write_tree(
        tmp_path,
        {"pyproject.toml": RUFF, "scripts/tool.py": pep723('"paho-mqtt==2.1.0", "requests>=2"')},
    )

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 1
    assert "scripts/tool.py: requests>=2" in result.stdout
    assert "paho-mqtt" not in result.stdout


def test_pep723_pinned_dependency_passes(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree
) -> None:
    write_tree(tmp_path, {"pyproject.toml": RUFF, "scripts/tool.py": pep723('"paho-mqtt==2.1.0"')})

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 0, result.stdout
    assert "checked 3 references" in result.stdout


def test_pep723_text_inside_a_string_literal_is_not_a_block(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree
) -> None:
    source = 'FIXTURE = """\n# /// script\n# dependencies = ["requests"]\n# ///\n"""\n'
    write_tree(tmp_path, project_tree(**{"svc/fixture.py": source}))

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 0, result.stdout
    assert "checked 3 references" in result.stdout


@pytest.mark.parametrize("requires", [">=3.12", ">=3.14", ">=3.13.1", ">3.13", "==3.13"])
def test_requires_python_that_differs_from_ruff_target_fails(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree, requires: str
) -> None:
    write_tree(
        tmp_path, project_tree(**{"svc/pyproject.toml": pyproject('"a==1"', requires=requires)})
    )

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 1, result.stdout
    assert f"requires-python {requires}" in result.stdout
    assert "pyproject.toml tool.ruff target-version py313" in result.stdout


def test_pep723_requires_python_that_differs_fails(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree
) -> None:
    write_tree(tmp_path, {"pyproject.toml": RUFF, "s.py": pep723('"a==1"', requires=">=3.12")})

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 1
    assert "s.py: requires-python >=3.12" in result.stdout


def test_ruff_target_version_is_the_source_of_the_floor(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree
) -> None:
    write_tree(tmp_path, project_tree(**{"pyproject.toml": RUFF.replace("py313", "py314")}))

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 1
    assert "requires-python >=3.13" in result.stdout
    assert "differs from >=3.14" in result.stdout


def test_missing_requires_python_fails(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree
) -> None:
    bare = '[project]\nname = "svc"\nversion = "0"\ndependencies = ["a==1"]\n'
    write_tree(tmp_path, project_tree(**{"svc/pyproject.toml": bare}))

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 1
    assert "requires-python is missing" in result.stdout


def test_dependencies_without_a_sibling_lock_fail(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree
) -> None:
    files = project_tree()
    del files["svc/uv.lock"]
    write_tree(tmp_path, files)

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 1
    assert "svc/pyproject.toml: no uv.lock beside it" in result.stdout


WORKSPACE_ROOT = RUFF + '[tool.uv.workspace]\nmembers = ["svc"]\n'


def test_workspace_member_is_locked_by_the_root_lock(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree
) -> None:
    files = project_tree(**{"pyproject.toml": WORKSPACE_ROOT, "uv.lock": ""})
    del files["svc/uv.lock"]
    write_tree(tmp_path, files)

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 0, result.stdout


def test_workspace_member_without_a_root_lock_fails(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree
) -> None:
    files = project_tree(**{"pyproject.toml": WORKSPACE_ROOT})
    del files["svc/uv.lock"]
    write_tree(tmp_path, files)

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 1
    assert "svc/pyproject.toml: no uv.lock beside it" in result.stdout


def test_project_outside_the_workspace_members_needs_its_own_lock(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree
) -> None:
    other = pyproject('"pydantic==2.1.0"')
    files = project_tree(
        **{"pyproject.toml": WORKSPACE_ROOT, "uv.lock": "", "other/pyproject.toml": other}
    )
    write_tree(tmp_path, files)

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 1
    assert "other/pyproject.toml: no uv.lock beside it" in result.stdout


def test_missing_root_pyproject_fails_when_a_floor_is_needed(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree
) -> None:
    files = project_tree()
    del files["pyproject.toml"]
    write_tree(tmp_path, files)

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 1
    assert "cannot read the root pyproject.toml" in result.stdout


def test_project_without_dependencies_needs_no_lock(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree
) -> None:
    write_tree(tmp_path, {"pyproject.toml": RUFF, "svc/pyproject.toml": pyproject()})

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 0, result.stdout
    assert "checked 2 references" in result.stdout


@pytest.mark.parametrize("ignored", [".planning", "docs", "node_modules", ".git", "build", ".venv"])
def test_ignored_directories_are_not_scanned(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree, ignored: str
) -> None:
    write_tree(tmp_path, project_tree(**{f"{ignored}/pyproject.toml": pyproject('"bad>=1"')}))

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 0, result.stdout
    assert "checked 3 references" in result.stdout


def test_empty_tree_exits_2_instead_of_passing(tmp_path: Path, run_check: RunCheck) -> None:
    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 2
    assert "checked 0 references" in result.stdout


@pytest.mark.parametrize(("min_refs", "expected"), [("3", 0), ("4", 2)])
def test_min_refs_is_the_bound_and_one_past_it(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree, min_refs: str, expected: int
) -> None:
    write_tree(tmp_path, project_tree())

    result = run_check(SCRIPT, "--root", str(tmp_path), "--min-refs", min_refs)

    assert result.returncode == expected, result.stdout
