"""The Spark session: local mode in one JVM, as SPIKE-06 sized it."""

from pyspark.sql import SparkSession

from refinement_processor.settings import (
    SPARK_MASTER,
    SPARK_SCRATCH_DIR,
    SPARK_SHUFFLE_PARTITIONS,
    STATE_STORE_PROVIDER,
)


def create_session() -> SparkSession:
    spark = (
        SparkSession.builder.master(SPARK_MASTER)
        .appName("refinement-processor")
        # Fixed in the checkpoint once a query has started, so a change needs a new checkpoint.
        .config("spark.sql.shuffle.partitions", str(SPARK_SHUFFLE_PARTITIONS))
        .config("spark.sql.streaming.stateStore.providerClass", STATE_STORE_PROVIDER)
        .config("spark.ui.enabled", "false")
        .config("spark.sql.session.timeZone", "UTC")
        .config("spark.sql.warehouse.dir", f"{SPARK_SCRATCH_DIR}/spark-warehouse")
        .config("spark.local.dir", f"{SPARK_SCRATCH_DIR}/spark-local")
        .getOrCreate()
    )
    spark.sparkContext.setLogLevel("WARN")
    return spark
