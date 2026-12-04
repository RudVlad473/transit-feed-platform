"""The layout the import contracts rely on.

import-linter reads packages only: a folder without `__init__.py` is left out of its graph, and the
contracts then pass without having looked at the modules in it.
"""

from pathlib import Path

PIPELINE = Path(__file__).parents[1] / "pipeline"


def test_every_module_folder_under_pipeline_is_a_package() -> None:
    folders = {PIPELINE} | {module.parent for module in PIPELINE.rglob("*.py")}

    not_packages = sorted(
        str(folder.relative_to(PIPELINE))
        for folder in folders
        if not (folder / "__init__.py").is_file()
    )

    assert not_packages == []
