"""One long-lived container that reads the history tables for a test.

A container and a JVM for every read took about 17 s each (2026-12-17).
"""

import contextlib
import json
import queue
import subprocess
import tempfile
import threading
import uuid
from collections.abc import Callable
from pathlib import Path
from typing import IO, NamedTuple

# .dockerignore keeps tests/ out of the image, so the script is handed to the image's Python.
SCRIPT = Path(__file__).with_name("history_rows.py")
# The stop of the session once the input has ended, or the removal of the container.
CLOSE_TIMEOUT_SECONDS = 60


class HistoryReadError(Exception):
    """The reader could not print the table; the message ends its error output."""


class _Running(NamedTuple):
    name: str
    process: subprocess.Popen[str]
    # The answer lines, then None once the output has ended.
    answers: queue.Queue[str | None]
    errors: IO[bytes]


def _receive_answers(process: subprocess.Popen[str], answers: queue.Queue[str | None]) -> None:
    assert process.stdout is not None
    for line in process.stdout:
        # Anything else the container prints is not an answer.
        if line.startswith(('{"rows": ', '{"error": ')):
            answers.put(line)
    answers.put(None)


class HistoryReader:
    """Started at the first read; a read with no answer discards it, so the next starts anew."""

    def __init__(
        self, image_command: Callable[[str], list[str]], answer_timeout_seconds: float
    ) -> None:
        """`image_command` is `docker run -i` of the image, for a container of the name given."""
        self._image_command = image_command
        self._answer_timeout_seconds = answer_timeout_seconds
        self._running: _Running | None = None

    def rows(self, table: str) -> list[dict[str, object]]:
        running = self._running or self._start()
        try:
            answer = json.loads(self._ask(running, table))
        except BaseException:
            # An answer still on its way would be taken for the next request's.
            self._discard()
            raise
        if "error" in answer:
            # Its session may be what failed, so the next read gets a new one.
            self._discard()
            raise HistoryReadError(answer["error"][-3000:])
        rows: list[dict[str, object]] = answer["rows"]
        return rows

    def close(self) -> None:
        """End the input, so the reader stops its session and the container goes."""
        if self._running is None:
            return
        process = self._running.process
        assert process.stdin is not None
        with contextlib.suppress(BrokenPipeError):
            process.stdin.close()
        with contextlib.suppress(subprocess.TimeoutExpired):
            process.wait(timeout=CLOSE_TIMEOUT_SECONDS)
        self._discard()

    def _start(self) -> _Running:
        name = f"history-reader-{uuid.uuid4().hex}"
        errors = tempfile.TemporaryFile()  # noqa: SIM115  # closed with the reader
        process = subprocess.Popen(  # noqa: S603  # a fixed command and a script of this repository
            [*self._image_command(name), "python", "-c", SCRIPT.read_text(encoding="utf-8")],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=errors,
            text=True,
            encoding="utf-8",
        )
        answers: queue.Queue[str | None] = queue.Queue()
        threading.Thread(target=_receive_answers, args=(process, answers), daemon=True).start()
        self._running = _Running(name, process, answers, errors)
        return self._running

    def _ask(self, running: _Running, table: str) -> str:
        assert running.process.stdin is not None
        # A reader that has exited breaks the pipe; the end of its output says so below.
        with contextlib.suppress(BrokenPipeError):
            running.process.stdin.write(f"{table}\n")
            running.process.stdin.flush()
        try:
            answer = running.answers.get(timeout=self._answer_timeout_seconds)
        except queue.Empty:
            what = f"no answer within {self._answer_timeout_seconds} s"
        else:
            if answer is not None:
                return answer
            what = "the reader exited"
        running.errors.seek(0)
        output = running.errors.read().decode("utf-8", errors="replace")
        raise HistoryReadError(f"{what}: {output[-3000:]}")

    def _discard(self) -> None:
        if self._running is None:
            return
        running, self._running = self._running, None
        if running.process.poll() is None:
            # Killing the client alone would leave the container running.
            subprocess.run(  # noqa: S603  # removes the container this object started
                ["docker", "rm", "--force", running.name],  # noqa: S607  # docker is taken from PATH
                capture_output=True,
                check=False,
                timeout=CLOSE_TIMEOUT_SECONDS,
            )
            running.process.kill()
            running.process.wait(timeout=CLOSE_TIMEOUT_SECONDS)
        running.errors.close()
