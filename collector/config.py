"""Paths for a local rerun. Nothing machine-specific is stored in this repo.

GROK_ASSETS_DIR
    Directory of transcript dump files named 01M8J*.txt. Required.
    Set it in the environment when you run the collector. Do not commit it.

GROK_USAGE_OUT
    Where build.py writes usage.json. Defaults to ../data/usage.json.
"""
import os
from pathlib import Path


def assets_dir():
    d = os.environ.get("GROK_ASSETS_DIR", "").strip()
    if not d:
        raise SystemExit(
            "Set GROK_ASSETS_DIR to the directory of transcript dump files "
            "named 01M8J*.txt before running the collector."
        )
    return d if d.endswith(os.sep) else d + os.sep


def usage_out_path():
    override = os.environ.get("GROK_USAGE_OUT", "").strip()
    if override:
        return override
    return str(Path(__file__).resolve().parents[1] / "data" / "usage.json")
