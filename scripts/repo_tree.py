"""The repository files the check scripts look at: everything outside the ignored directories."""

import os
from collections.abc import Iterator
from pathlib import Path

# Planning notes and documentation quote violating examples on purpose; the rest is tool output.
IGNORED_DIRS = frozenset({".planning", "docs", "node_modules", ".git", "build", ".venv"})


def iter_files(root: Path) -> Iterator[Path]:
    """Yield every file under root in a stable order, skipping the ignored directories."""
    for directory, subdirectories, filenames in os.walk(root):
        subdirectories[:] = sorted(d for d in subdirectories if d not in IGNORED_DIRS)
        for filename in sorted(filenames):
            yield Path(directory) / filename
