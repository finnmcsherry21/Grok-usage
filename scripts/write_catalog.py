#!/usr/bin/env python3
"""Write data/catalog.json from the files currently in data/.

The page loads usage.json plus every name listed here, and hides a panel
when its file is absent. GitHub Pages regenerates this file on deploy.
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "data"
ALLOW = {".csv", ".json", ".md", ".svg"}


def main():
    names = sorted(
        p.relative_to(ROOT).as_posix()
        for p in ROOT.rglob("*")
        if p.is_file() and p.suffix.lower() in ALLOW and p.name != "catalog.json"
    )
    (ROOT / "catalog.json").write_text(
        json.dumps({"files": names}, indent=2) + "\n", encoding="utf-8"
    )


if __name__ == "__main__":
    main()
