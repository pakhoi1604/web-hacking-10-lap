import os, sys, pathlib
import pytest

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "attacker"))

try:
    import yaml
    MANIFEST = yaml.safe_load((ROOT / "lab.yaml").read_text())
except Exception:
    MANIFEST = {}


@pytest.fixture(scope="session")
def base_url():
    port = os.environ.get("GATEWAY_PORT", "8080")
    return f"http://127.0.0.1:{port}"


@pytest.fixture(scope="session")
def manifest():
    return MANIFEST
