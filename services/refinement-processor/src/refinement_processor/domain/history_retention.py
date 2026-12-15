"""How much of the history is kept: the rule behind the upkeep's deletion (D-02).

Pure: no Spark and no clock. The cutoff comes from the day the upkeep is run for, never from now,
so running it again for a past day deletes nothing the first run left.
"""

from datetime import UTC, date, datetime, time, timedelta


def expired_before(run_date: date, kept_days: int) -> datetime:
    """The instant before which a row is expired: 00:00 UTC of the oldest kept day.

    The kept days are `kept_days` complete days ending with `run_date`; a row of a day after
    `run_date` is later than the cutoff and kept.
    """
    if kept_days < 1:
        raise ValueError(f"kept_days must be at least 1, not {kept_days}")
    oldest_kept = run_date - timedelta(days=kept_days - 1)
    return datetime.combine(oldest_kept, time.min, tzinfo=UTC)
