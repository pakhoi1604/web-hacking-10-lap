from pathlib import Path

import pytest
import yaml

ROOT = Path(__file__).resolve().parent.parent


@pytest.fixture(scope="session")
def manifest():
    data = yaml.safe_load((ROOT / "lab.yaml").read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        raise ValueError("lab.yaml must contain a mapping")
    return data
