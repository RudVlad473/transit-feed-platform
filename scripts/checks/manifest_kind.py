"""The manifest `kind` values the check scripts decide on; each equals the manifest string."""

from enum import StrEnum


class Kind(StrEnum):
    KAFKA_TOPIC = "KafkaTopic"
    DEPLOYMENT = "Deployment"
    STATEFUL_SET = "StatefulSet"
    DAEMON_SET = "DaemonSet"
    JOB = "Job"
    CRON_JOB = "CronJob"
    KAFKA_NODE_POOL = "KafkaNodePool"
    KAFKA = "Kafka"
    SECRET = "Secret"  # noqa: S105  # the Kubernetes kind named Secret, not a password
    CONFIG_MAP = "ConfigMap"
    LIST = "List"
