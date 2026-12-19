"""A Python script run inside the built image, for what only the image's own JVM shows."""

import subprocess


def run_in_image(script: str, environment: dict[str, str]) -> str:
    """The script's standard output."""
    command = ["docker", "run", "--rm", "-i", "--pull=never"]
    for name, value in environment.items():
        command += ["--env", f"{name}={value}"]
    command += ["refinement-processor:dev", "python", "-"]
    return subprocess.run(  # noqa: S603  # a fixed command and a script of this folder
        command, input=script, capture_output=True, text=True, check=True
    ).stdout
