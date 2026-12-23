"""The Spark session: local mode in one JVM, as SPIKE-06 sized it.

Wiring of the entry layer, for both entry points: `__main__` and `upkeep`.
"""

from collections.abc import Mapping

from pyspark.sql import SparkSession

from refinement_processor.settings import SPARK_SESSION, Settings


def _lake_catalog(settings: Settings) -> dict[str, str]:
    """The Iceberg REST catalog `lake` over the object store; empty when no catalog is set.

    Both APIs of the store take SigV4 with the same keys, and its S3 answers path-style requests
    only. The keys are never options here: PySpark puts every option on the JVM's command line,
    which any process can read. The AWS SDK in the JVM reads AWS_ACCESS_KEY_ID and
    AWS_SECRET_ACCESS_KEY from the environment it inherits.
    """
    if settings.catalog_uri is None:
        return {}
    endpoint = settings.s3_endpoint
    if (
        endpoint is None
        or settings.aws_access_key_id is None
        or settings.aws_secret_access_key is None
    ):
        raise ValueError("CATALOG_URI needs S3_ENDPOINT, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY")
    return {
        "spark.sql.extensions": "org.apache.iceberg.spark.extensions.IcebergSparkSessionExtensions",
        "spark.sql.catalog.lake": "org.apache.iceberg.spark.SparkCatalog",
        "spark.sql.catalog.lake.type": "rest",
        "spark.sql.catalog.lake.uri": settings.catalog_uri,
        "spark.sql.catalog.lake.warehouse": settings.history_warehouse,
        "spark.sql.catalog.lake.rest.auth.type": "sigv4",
        "spark.sql.catalog.lake.rest.signing-name": "s3",
        "spark.sql.catalog.lake.rest.signing-region": "us-east-1",
        "spark.sql.catalog.lake.io-impl": "org.apache.iceberg.aws.s3.S3FileIO",
        "spark.sql.catalog.lake.s3.endpoint": endpoint,
        "spark.sql.catalog.lake.s3.path-style-access": "true",
        "spark.sql.catalog.lake.client.region": "us-east-1",
    }


def create_session(settings: Settings, *, options: Mapping[str, str] | None = None) -> SparkSession:
    """A session with the processor's settings and, on top of them, `options`."""
    builder = (
        SparkSession.builder.master(SPARK_SESSION.master)
        .appName("refinement-processor")
        # Fixed in the checkpoint once a query has started, so a change needs a new checkpoint.
        .config("spark.sql.shuffle.partitions", str(SPARK_SESSION.shuffle_partitions))
        .config("spark.sql.streaming.stateStore.providerClass", SPARK_SESSION.state_store_provider)
        .config("spark.ui.enabled", "false")
        .config("spark.sql.session.timeZone", "UTC")
        .config("spark.sql.warehouse.dir", f"{SPARK_SESSION.scratch_dir}/spark-warehouse")
        .config("spark.local.dir", f"{SPARK_SESSION.scratch_dir}/spark-local")
    )
    for key, value in (_lake_catalog(settings) | dict(options or {})).items():
        builder = builder.config(key, value)
    spark = builder.getOrCreate()
    spark.sparkContext.setLogLevel("WARN")
    return spark
