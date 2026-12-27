"""Git in a repository a test makes for itself."""

import os
import subprocess
from pathlib import Path


def build_git_environment() -> dict[str, str]:
    """Give the environment for git in such a repository: a fixed identity and no other setting.

    A GIT_ variable, which a hook sets, would point every command at the repository under test.
    """
    inherited = {name: value for name, value in os.environ.items() if not name.startswith("GIT_")}
    return inherited | {
        "GIT_CONFIG_GLOBAL": os.devnull,
        "GIT_CONFIG_NOSYSTEM": "1",
        "GIT_AUTHOR_NAME": "test",
        "GIT_AUTHOR_EMAIL": "test@example.invalid",
        "GIT_COMMITTER_NAME": "test",
        "GIT_COMMITTER_EMAIL": "test@example.invalid",
    }


def run_git(repository: Path, *arguments: str) -> None:
    command = ["git", "-C", str(repository), *arguments]
    subprocess.run(command, env=build_git_environment(), check=True)  # noqa: S603  # a test's own call
