"""The Spark session: local mode in one JVM, as SPIKE-06 sized it."""

from pyspark.sql import SparkSession

from refinement_processor.settings import SPARK_SESSION


def create_session() -> SparkSession:
    spark = (
        SparkSession.builder.master(SPARK_SESSION.master)
        .appName("refinement-processor")
        # Fixed in the checkpoint once a query has started, so a change needs a new checkpoint.
        .config("spark.sql.shuffle.partitions", str(SPARK_SESSION.shuffle_partitions))
        .config("spark.sql.streaming.stateStore.providerClass", SPARK_SESSION.state_store_provider)
        .config("spark.ui.enabled", "false")
        .config("spark.sql.session.timeZone", "UTC")
        .config("spark.sql.warehouse.dir", f"{SPARK_SESSION.scratch_dir}/spark-warehouse")
        .config("spark.local.dir", f"{SPARK_SESSION.scratch_dir}/spark-local")
        .getOrCreate()
    )
    spark.sparkContext.setLogLevel("WARN")
    return spark
