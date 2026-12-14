"""Which topic Kafka is holding under a name: a topic deleted and created again has a new id."""

from confluent_kafka import TopicCollection
from confluent_kafka.admin import AdminClient

from refinement_processor.settings import TOPIC_DESCRIBE_TIMEOUT, Settings


def topic_id(settings: Settings, topic: str) -> str:
    admin = AdminClient({"bootstrap.servers": settings.kafka_bootstrap_servers})
    described = admin.describe_topics(TopicCollection([topic]))
    if topic not in described:
        raise LookupError(f"Kafka answered with no description of the topic {topic}")
    description = described[topic].result(timeout=TOPIC_DESCRIBE_TIMEOUT.total_seconds())
    return str(description.topic_id)
