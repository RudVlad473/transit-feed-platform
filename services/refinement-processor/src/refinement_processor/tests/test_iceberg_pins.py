"""The image's Iceberg jars agree with the pyspark pin (HIST-04).

The Iceberg runtime is built for one Spark minor and one Scala version, and the AWS bundle is
released with it. The versions are read from the Dockerfile's ADD URLs and from pyproject.toml's
`pyspark==` line, so a pin moved to another file escapes these cases.
"""

import re
from pathlib import Path

SERVICE = Path(__file__).parents[3]

# The artifact directory and the version directory of each jar's Maven Central URL.
RUNTIME_URL = r"/iceberg-spark-runtime-(\d+\.\d+)_(\d+\.\d+)/(\d+\.\d+\.\d+)/"
BUNDLE_URL = r"/iceberg-aws-bundle/(\d+\.\d+\.\d+)/"


def pinned(pattern: str, file: str) -> tuple[str, ...]:
    """The groups of the one match of `pattern` in a file of the service."""
    matches = list(re.finditer(pattern, (SERVICE / file).read_text(encoding="utf-8")))
    assert len(matches) == 1, f"{file} holds {len(matches)} matches of {pattern}"
    return matches[0].groups()


def test_the_iceberg_runtime_is_built_for_the_pinned_pyspark_minor() -> None:
    (pyspark_minor,) = pinned(r'"pyspark==(\d+\.\d+)\.\d+"', "pyproject.toml")

    spark_minor, _, _ = pinned(RUNTIME_URL, "Dockerfile")

    assert spark_minor == pyspark_minor


def test_the_iceberg_runtime_has_the_scala_version_of_the_spark_jars() -> None:
    (connector_scala,) = pinned(r"/spark-sql-kafka-0-10_(\d+\.\d+)/", "Dockerfile")

    _, scala, _ = pinned(RUNTIME_URL, "Dockerfile")

    assert scala == connector_scala


def test_the_aws_bundle_has_the_version_of_the_iceberg_runtime() -> None:
    _, _, runtime_version = pinned(RUNTIME_URL, "Dockerfile")

    (bundle_version,) = pinned(BUNDLE_URL, "Dockerfile")

    assert bundle_version == runtime_version
