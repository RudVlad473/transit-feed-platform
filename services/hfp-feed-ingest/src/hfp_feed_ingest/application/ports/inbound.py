"""What brings data into the use case, as function types matched by shape."""

from collections.abc import Callable
from datetime import datetime

Clock = Callable[[], datetime]
