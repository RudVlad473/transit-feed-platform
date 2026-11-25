"""Types and constants the check-script tests share; the fixtures themselves are in conftest.py."""

import subprocess
from collections.abc import Callable, Mapping
from pathlib import Path

RunCheck = Callable[..., subprocess.CompletedProcess[str]]
WriteTree = Callable[[Path, Mapping[str, str]], None]

# A digest is "@sha256:" followed by 64 lowercase hex characters (CONVENTIONS, Versions and pins).
DIGEST = "sha256:" + "a" * 64
