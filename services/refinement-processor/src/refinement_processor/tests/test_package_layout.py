"""The layout the import contracts rely on.

import-linter reads packages only: a folder without `__init__.py` is left out of its graph, and the
contracts then pass without having looked at the modules in it.
"""

from pathlib import Path

PACKAGE = Path(__file__).parents[1]


def test_every_module_folder_in_the_package_is_a_package() -> None:
    folders = {PACKAGE} | {module.parent for module in PACKAGE.rglob("*.py")}

    not_packages = sorted(
        str(folder.relative_to(PACKAGE))
        for folder in folders
        if not (folder / "__init__.py").is_file()
    )

    assert not_packages == []
