from datetime import datetime, timedelta


class SteppedClock:
    """A clock that moves only when a case advances it."""

    def __init__(self, start: datetime) -> None:
        self.now = start

    def __call__(self) -> datetime:
        return self.now

    def advance(self, by: timedelta) -> None:
        self.now += by
