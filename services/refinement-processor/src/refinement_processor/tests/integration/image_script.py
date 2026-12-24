"""A Python script run inside the built image, for what only the image's own JVM shows."""

import subprocess
import uuid

from testcontainers.core.labels import LABEL_SESSION_ID, SESSION_ID

from transit_testing.containers import TIMEOUT_SECONDS

# Below the suite's limit per case (pyproject.toml), so a hung session fails here with its command.
IMAGE_SCRIPT_TIMEOUT_SECONDS = 120


def run_in_image(script: str, environment: dict[str, str], network: str | None = None) -> str:
    """The script's standard output.

    Ryuk removes the container if this process is killed, for a test that requests the `reaper`
    fixture.
    """
    container = f"refinement-script-{uuid.uuid4().hex}"
    command = ["docker", "run", "--rm", "-i", "--pull=never", "--name", container]
    command += ["--label", f"{LABEL_SESSION_ID}={SESSION_ID}"]
    command += [] if network is None else ["--network", network]
    for name, value in environment.items():
        command += ["--env", f"{name}={value}"]
    command += ["refinement-processor:dev", "python", "-"]
    try:
        return subprocess.run(  # noqa: S603  # a fixed command and a script of this folder
            command,
            input=script,
            capture_output=True,
            text=True,
            check=True,
            timeout=IMAGE_SCRIPT_TIMEOUT_SECONDS,
        ).stdout
    except subprocess.TimeoutExpired:
        # The timeout ends only the `docker run` client, not the container.
        subprocess.run(  # noqa: S603  # a fixed command and a name made above
            ["docker", "rm", "--force", container],  # noqa: S607  # docker is found on PATH
            capture_output=True,
            check=True,
            timeout=TIMEOUT_SECONDS,
        )
        raise
