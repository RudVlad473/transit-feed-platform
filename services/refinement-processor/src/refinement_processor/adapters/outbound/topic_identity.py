"""Which topic Kafka is holding under a name: a topic deleted and created again has a new id.

The archive keeps one checkpoint directory per id, so a new topic is read from its start, and the
directories are what is remembered of the topics held before.
"""

from pathlib import Path

from confluent_kafka import TopicCollection
from confluent_kafka.admin import AdminClient

from refinement_processor.settings import TOPIC_DESCRIBE_TIMEOUT, Settings

# A topic id is standard base64 (confluent-kafka 2.16.2), and "/" cannot be part of a file name.
_TO_DIRECTORY = str.maketrans("+/", "-_")
_TO_TOPIC_ID = str.maketrans("-_", "+/")


def topic_id(settings: Settings, topic: str) -> str:
    admin = AdminClient({"bootstrap.servers": settings.kafka_bootstrap_servers})
    described = admin.describe_topics(TopicCollection([topic]))
    if topic not in described:
        raise LookupError(f"Kafka answered with no description of the topic {topic}")
    description = described[topic].result(timeout=TOPIC_DESCRIBE_TIMEOUT.total_seconds())
    return str(description.topic_id)


def build_checkpoint_dir(table_dir: str, topic_id: str) -> str:
    return f"{table_dir}/{topic_id.translate(_TO_DIRECTORY)}"


def load_earlier_checkpoint(table_dir: str, topic_id: str) -> tuple[str, str] | None:
    """The topic id checkpointed here before this one, and the last offsets held for it.

    None once `topic_id` has a directory of its own, so a new id is told of at its first start,
    and None when no other has one. The offsets are the last line of the newest file under
    `offsets/`, as text, or `unknown`.
    """
    if Path(build_checkpoint_dir(table_dir, topic_id)).exists() or not Path(table_dir).is_dir():
        return None
    others = [path for path in Path(table_dir).iterdir() if path.is_dir()]
    if not others:
        return None
    newest = max(others, key=_load_written_time)
    return newest.name.translate(_TO_TOPIC_ID), _load_last_offsets(newest)


def _load_written_time(checkpoint: Path) -> float:
    offsets = checkpoint / "offsets"
    return (offsets if offsets.is_dir() else checkpoint).stat().st_mtime


def _load_last_offsets(checkpoint: Path) -> str:
    # One file per batch, named by its number; Hadoop's checksum files sit beside them.
    batches = [path for path in (checkpoint / "offsets").glob("*") if path.name.isdigit()]
    if not batches:
        return "unknown"
    lines = max(batches, key=lambda path: int(path.name)).read_text(encoding="utf-8").splitlines()
    return lines[-1] if lines else "unknown"
