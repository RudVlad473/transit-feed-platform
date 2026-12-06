"""Download the jars of a manifest into a directory, each held by its SHA-256.

    fetch_jars.py MANIFEST TARGET_DIRECTORY

Each manifest line is `<sha256> <url>`; blank lines and `#` lines are skipped. The file is named
after the last part of the URL. A URL outside Maven Central, or a download whose SHA-256 differs,
stops the run with a non-zero status before anything is written for that jar. The Dockerfile runs
this in a build stage, and only the verified files reach the image.
"""

import hashlib
import sys
import urllib.request
from pathlib import Path

ALLOWED_URL_PREFIX = "https://repo1.maven.org/maven2/"
TIMEOUT_SECONDS = 120
JAR_MODE = 0o644


def fetch(url: str, expected_sha256: str, target: Path) -> None:
    if not url.startswith(ALLOWED_URL_PREFIX):
        raise SystemExit(f"{url} is not under {ALLOWED_URL_PREFIX}")
    with urllib.request.urlopen(url, timeout=TIMEOUT_SECONDS) as response:  # noqa: S310  # the prefix is checked just above
        content = response.read()
    actual = hashlib.sha256(content).hexdigest()
    if actual != expected_sha256:
        raise SystemExit(f"{url}: SHA-256 is {actual}, the manifest says {expected_sha256}")
    target.write_bytes(content)
    target.chmod(JAR_MODE)


def main(argv: list[str]) -> int:
    if len(argv) != 2:
        print(__doc__, file=sys.stderr)
        return 2
    manifest, directory = Path(argv[0]), Path(argv[1])
    directory.mkdir(parents=True, exist_ok=True)
    fetched = 0
    for line in manifest.read_text(encoding="utf-8").splitlines():
        if not line.strip() or line.startswith("#"):
            continue
        expected_sha256, url = line.split()
        fetch(url, expected_sha256, directory / url.rsplit("/", 1)[1])
        fetched += 1
    print(f"fetched {fetched} jars into {directory}")
    return 0 if fetched else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
