from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent


def load(name):
    return yaml.safe_load((ROOT / name).read_text(encoding="utf-8"))


def test_base_stack_is_loopback_only():
    compose = load("docker-compose.yml")
    ports = compose["services"]["victim"]["ports"]
    assert ports
    assert all(str(port).startswith("127.0.0.1:") for port in ports)


def test_secure_overlay_swaps_only_the_victim_adapter():
    overlay = load("docker-compose.secure.yml")
    assert set(overlay["services"]) == {"victim"}
    assert overlay["services"]["victim"]["build"] == "./defense"


def test_observer_is_optional_and_not_published():
    observer = load("docker-compose.yml")["services"]["observer"]
    assert observer["profiles"] == ["debug"]
    assert "ports" not in observer
