"""The recorded subjects on a fresh registry, seeded from the schemas at `SCHEMA_BASELINE_REF`.

A working-tree schema that breaks its baseline is refused by the registry, so the `registry_url`
fixture, which registers every subject, errors.
"""

from transit_testing.containers import run_schema_registry


def test_registering_every_subject_again_answers_the_same_ids(registry_url: str) -> None:
    # The cluster start runs register-all on every start.
    first = run_schema_registry("register-all", registry_url)
    assert first

    second = run_schema_registry("register-all", registry_url)

    assert second == first


def test_every_subject_is_compatible_in_its_recorded_mode(registry_url: str) -> None:
    report = run_schema_registry("check-compat", registry_url)

    assert report.startswith("ok ")
