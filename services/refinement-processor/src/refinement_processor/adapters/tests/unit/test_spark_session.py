import pytest

from refinement_processor.adapters.spark_session import create_session
from refinement_processor.settings import Settings

CATALOG_ENVIRONMENT = {
    "CATALOG_URI": "http://store:8181",
    "S3_ENDPOINT": "http://store:8333",
    "AWS_ACCESS_KEY_ID": "key-of-the-store",
    "AWS_SECRET_ACCESS_KEY": "secret-of-the-store",
}


@pytest.mark.parametrize("missing", ["S3_ENDPOINT", "AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY"])
def test_a_catalog_without_its_store_or_a_key_starts_no_session(
    monkeypatch: pytest.MonkeyPatch, missing: str
) -> None:
    for name, value in CATALOG_ENVIRONMENT.items():
        monkeypatch.setenv(name, value)
    monkeypatch.delenv(missing)
    settings = Settings.model_validate(
        {"kafka_bootstrap_servers": "k:9092", "schema_registry_url": "u"}
    )

    with pytest.raises(ValueError, match=f"CATALOG_URI needs .*{missing}"):
        create_session(settings)
