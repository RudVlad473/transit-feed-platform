"""Chooses a Hypothesis seed for every run and prints it, so that a failure can be replayed.

Hypothesis prints no seed on a passing run, and pytest-randomly's seed does not make its examples
repeat (hypothesis 6.170.27 with pytest-randomly 5.1.0, observed).
"""

import secrets

import pytest
from hypothesis import settings


def pytest_configure(config: pytest.Config) -> None:
    # When CI is set, hypothesis 6.170.27 loads a derandomized profile, which ignores the seed:
    # seeds 1 and 2 drew the same examples (observed).
    settings.register_profile("seeded", settings.default, derandomize=False)
    settings.load_profile("seeded")
    if config.getoption("--hypothesis-seed") is None:
        config.option.hypothesis_seed = str(secrets.randbits(32))


def pytest_report_header(config: pytest.Config) -> str:
    return f"hypothesis seed: --hypothesis-seed={config.getoption('--hypothesis-seed')}"


def pytest_terminal_summary(
    terminalreporter: pytest.TerminalReporter, config: pytest.Config
) -> None:
    # -q hides the report header, so a quiet run prints the seed at its end.
    if config.get_verbosity() < 0:
        terminalreporter.write_line(pytest_report_header(config))
