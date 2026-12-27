"""secret_scan.fish run by the real fish, git and gitleaks on a repository made for the case."""

import os
import shutil
import subprocess
from pathlib import Path

import pytest

REPO_ROOT = Path(__file__).parents[4]
SCAN_SCRIPT = REPO_ROOT / "scripts" / "checks" / "secret_scan.fish"
GITLEAKS_CONFIG = Path("shared/configs/supply-chain/.gitleaks.toml")
# The shape of a GitHub token, joined at run time: this repository's scan reads this file and the
# compiled cache, and Python would fold two literals added with `+` into one.
PLANTED = "".join(["ghp_", "wB7rQ2mK9xT4vN6pL1sD8fH3jZ5cY0aUeG2i"])


def build_environment() -> dict[str, str]:
    # A GIT_ variable, which a hook sets, would point every command below at the real repository.
    inherited = {name: value for name, value in os.environ.items() if not name.startswith("GIT_")}
    return inherited | {
        "GIT_CONFIG_GLOBAL": os.devnull,
        "GIT_CONFIG_NOSYSTEM": "1",
        "GIT_AUTHOR_NAME": "case",
        "GIT_AUTHOR_EMAIL": "case@example.invalid",
        "GIT_COMMITTER_NAME": "case",
        "GIT_COMMITTER_EMAIL": "case@example.invalid",
    }


def git(repository: Path, *arguments: str) -> None:
    command = ["git", *arguments]
    subprocess.run(command, cwd=repository, env=build_environment(), check=True)  # noqa: S603  # our own arguments


def commit_file(repository: Path, name: str, content: str) -> None:
    (repository / name).write_text(content)
    git(repository, "add", name)
    git(repository, "commit", "--quiet", "-m", name)


def merge_adding(repository: Path, content: str) -> None:
    """A repository whose last commit is a merge that itself adds a file, ahead of origin/main."""
    git(repository, "init", "--quiet", "--initial-branch=main")
    (repository / GITLEAKS_CONFIG).parent.mkdir(parents=True)
    shutil.copy(REPO_ROOT / GITLEAKS_CONFIG, repository / GITLEAKS_CONFIG)
    git(repository, "add", str(GITLEAKS_CONFIG))
    commit_file(repository, "base.txt", "base")
    git(repository, "update-ref", "refs/remotes/origin/main", "HEAD")
    git(repository, "switch", "--quiet", "--create", "side")
    commit_file(repository, "side.txt", "side")
    git(repository, "switch", "--quiet", "main")
    commit_file(repository, "main.txt", "main")
    git(repository, "merge", "--quiet", "--no-commit", "side")
    commit_file(repository, "resolution.txt", content)


@pytest.mark.parametrize(
    "revisions",
    [["origin/main..HEAD"], ["--full-history", "--all"]],
    ids=["unpublished commits", "whole history"],
)
@pytest.mark.parametrize(
    ("resolution", "exit_status"),
    [(f"url = https://{PLANTED}@github.com\n", 1), ("resolved\n", 0)],
    ids=["a secret", "no secret"],
)
def test_the_scan_fails_when_a_merge_commit_itself_adds_a_secret(
    tmp_path: Path, revisions: list[str], resolution: str, exit_status: int
) -> None:
    merge_adding(tmp_path, resolution)
    call = "source $argv[1]; and scan_commits_for_secrets $argv[2..]"
    command = ["fish", "--no-config", "-c", call, str(SCAN_SCRIPT), *revisions]

    scan = subprocess.run(  # noqa: S603  # a fixed call of a script of this repository
        command,
        cwd=tmp_path,
        env=build_environment(),
        capture_output=True,
        text=True,
        check=False,
    )

    assert scan.returncode == exit_status, scan.stdout + scan.stderr
