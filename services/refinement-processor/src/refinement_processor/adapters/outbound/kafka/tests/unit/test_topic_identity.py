"""The archive's checkpoint directory of a topic id, and the earlier id it remembers.

A topic id is standard base64, so it can hold "+" and "/". The ids here are literals of that
form; the described topic is held by the integration cases.
"""

import os
from pathlib import Path

import pytest

from refinement_processor.adapters.outbound.kafka.topic_identity import (
    build_checkpoint_dir,
    load_earlier_checkpoint,
)

OLD_ID = "q7/Zf+3kRk2mPs1vQnT8dA"
# Its directory name sorts before OLD_ID's, as an upper-case letter sorts before "q".
EARLIER_ID = "Aa1+Bb2/Cc3dDd4eEe5fFg"
NEW_ID = "Xy9+Lm/4TQeR0aBcDeFgHw"


def checkpointed(
    table_dir: Path,
    topic_id: str,
    offsets: dict[str, str],
    *,
    offsets_time: int | None = None,
    checkpoint_time: int | None = None,
) -> None:
    """A checkpoint as a query leaves it, with these files under `offsets/`.

    The times are epoch seconds, set once the files are written, since writing a child changes
    its parent's time.
    """
    checkpoint = Path(build_checkpoint_dir(str(table_dir), topic_id))
    directory = checkpoint / "offsets"
    directory.mkdir(parents=True)
    for name, text in offsets.items():
        (directory / name).write_text(text, encoding="utf-8")
    if offsets_time is not None:
        os.utime(directory, (offsets_time, offsets_time))
    if checkpoint_time is not None:
        os.utime(checkpoint, (checkpoint_time, checkpoint_time))


def test_an_id_holding_a_slash_is_one_directory_of_the_tables(tmp_path: Path) -> None:
    directory = build_checkpoint_dir(str(tmp_path), OLD_ID)

    assert Path(directory).parent == tmp_path


@pytest.mark.parametrize(
    ("offsets", "answered"),
    [
        (
            {
                "9": 'v1\n{}\n{"raw":{"0":90}}',
                "10": 'v1\n{}\n{"raw":{"0":100}}',
                # Hadoop's checksum file beside each file it writes.
                ".10.crc": "crc",
            },
            '{"raw":{"0":100}}',
        ),
        ({}, "unknown"),
        ({"3": ""}, "unknown"),
    ],
    ids=["its newest offsets", "no offsets written", "an offsets file with no lines"],
)
def test_the_earlier_ids_checkpoint_is_answered_with_its_last_offsets(
    tmp_path: Path, offsets: dict[str, str], answered: str
) -> None:
    checkpointed(tmp_path, OLD_ID, offsets)

    earlier = load_earlier_checkpoint(str(tmp_path), NEW_ID)

    assert earlier == ("q7/Zf+3kRk2mPs1vQnT8dA", answered)


def test_of_two_earlier_checkpoints_the_one_whose_offsets_were_written_last_is_answered(
    tmp_path: Path,
) -> None:
    # Neither the last name nor the newest checkpoint directory is the answer.
    checkpointed(
        tmp_path,
        OLD_ID,
        {"7": 'v1\n{}\n{"raw":{"0":100}}'},
        offsets_time=1_500,
        checkpoint_time=3_000,
    )
    checkpointed(
        tmp_path,
        EARLIER_ID,
        {"5": 'v1\n{}\n{"raw":{"0":200}}'},
        offsets_time=2_000,
        checkpoint_time=1_000,
    )

    earlier = load_earlier_checkpoint(str(tmp_path), NEW_ID)

    assert earlier == ("Aa1+Bb2/Cc3dDd4eEe5fFg", '{"raw":{"0":200}}')


def test_an_id_that_has_a_checkpoint_already_is_not_told_of_again(tmp_path: Path) -> None:
    checkpointed(tmp_path, OLD_ID, {"0": "v1"})
    checkpointed(tmp_path, NEW_ID, {"0": "v1"})

    assert load_earlier_checkpoint(str(tmp_path), NEW_ID) is None


def test_a_first_start_has_no_earlier_checkpoint(tmp_path: Path) -> None:
    assert load_earlier_checkpoint(str(tmp_path / "positions"), NEW_ID) is None
