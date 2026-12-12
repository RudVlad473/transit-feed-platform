"""record_key: the key of one Vehicle's records."""

from hfp_feed_ingest.domain.record_key import record_key


def test_record_key_joins_operator_id_and_vehicle_number_with_a_slash() -> None:
    key = record_key("0055", "01216")

    assert key == "0055/01216"


def test_record_key_keeps_the_zero_padding() -> None:
    key = record_key("0012", "00007")

    assert key == "0012/00007"


def test_two_operators_with_the_same_vehicle_number_have_different_keys() -> None:
    other_operators_key = record_key("0012", "01216")

    key = record_key("0055", "01216")

    assert key != other_operators_key
