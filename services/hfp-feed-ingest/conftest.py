"""Chooses a Hypothesis seed for every run and prints it, so that a failure can be replayed.

Hypothesis prints no seed on a passing run, and pytest-randomly's seed does not make its examples
repeat (hypothesis 6.170.27 with pytest-randomly 5.1.0, observed).
"""

import secrets

import pytest
from hypothesis import HealthCheck, settings


def pytest_configure(config: pytest.Config) -> None:
    # derandomize: when CI is set, hypothesis 6.170.27 loads a derandomized profile, which ignores
    # the seed (seeds 1 and 2 drew the same examples, observed); a test holds it:
    # test_hypothesis_draws_other_examples_from_another_seed_also_under_ci.
    # too_slow and deadline: with no .hypothesis/ directory the first text strategy builds its
    # character tables (1.5 s against 0.07 s with the directory filled), and that failed a property
    # as "input generation is slow" (observed once, not reproduced in 5 runs, so no test holds it).
    settings.register_profile(
        "seeded",
        settings.default,
        derandomize=False,
        deadline=None,
        suppress_health_check=[HealthCheck.too_slow],
    )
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
