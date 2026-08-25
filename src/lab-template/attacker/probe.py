"""Fixed-checkpoint probe for the configured loopback-only lab target."""

from __future__ import annotations

import os
from pathlib import Path
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid

ROOT = Path(__file__).resolve().parent.parent
LAB_ID_PATTERN = re.compile(r"^[a-z0-9][a-z0-9_-]{0,62}$")
LAB_PORT_PATTERN = re.compile(r"^[0-9]{1,5}$")


def _parse_dotenv_value(value: str) -> str:
    value = value.strip()
    if len(value) >= 2:
        first = value[0]
        last = value[-1]
        if (first == '"' and last == '"') or (first == "'" and last == "'"):
            return value[1:-1]
    return value


def load_lab_config(root: Path = ROOT) -> dict:
    """Load only LAB_ID/LAB_PORT from .env, with process overrides."""
    values = {"LAB_ID": "lab00-template", "LAB_PORT": "8080"}
    env_file = root / ".env"
    if env_file.exists():
        for number, raw in enumerate(env_file.read_text(encoding="utf-8").splitlines(), 1):
            line = raw.strip()
            if not line or line.startswith("#"):
                continue
            if "=" not in line:
                raise ValueError(f"invalid .env assignment on line {number}")
            key, value = (part.strip() for part in line.split("=", 1))
            if key in values:
                values[key] = _parse_dotenv_value(value)
    for key in values:
        if key in os.environ:
            values[key] = os.environ[key]

    lab_id = values["LAB_ID"]
    if not LAB_ID_PATTERN.fullmatch(lab_id):
        raise ValueError("LAB_ID must match ^[a-z0-9][a-z0-9_-]{0,62}$")
    if not LAB_PORT_PATTERN.fullmatch(values["LAB_PORT"]):
        raise ValueError("LAB_PORT must be an integer")
    port = int(values["LAB_PORT"])
    if not 1024 <= port <= 65535:
        raise ValueError("LAB_PORT must be between 1024 and 65535")
    return {"lab_id": lab_id, "port": port, "base_url": f"http://127.0.0.1:{port}"}


def _validate_base_url(base_url: str) -> None:
    parsed = urllib.parse.urlsplit(base_url)
    actual = (parsed.scheme, parsed.hostname, parsed.path, parsed.query, parsed.fragment)
    if actual != ("http", "127.0.0.1", "", "", "") or parsed.username \
            or parsed.password or parsed.port is None:
        raise ValueError("probe target must be a configured 127.0.0.1 HTTP endpoint")


def measure(base_url: str, payload: str, request_id: str | None = None) -> dict:
    """Measure status, response length and duration without reading ground truth."""
    _validate_base_url(base_url)
    request_id = request_id or str(uuid.uuid4())
    query = urllib.parse.urlencode({"input": payload})
    request = urllib.request.Request(
        f"{base_url}/render?{query}", headers={"X-Request-ID": request_id}
    )
    started = time.perf_counter()
    try:
        with urllib.request.urlopen(request, timeout=5) as response:
            body = response.read()
            status = response.status
    except urllib.error.HTTPError as error:
        body = error.read()
        status = error.code

    return {
        "requestId": request_id,
        "payload": payload,
        "status": status,
        "length": len(body),
        "ms": round((time.perf_counter() - started) * 1000, 1),
    }


def probe(base_url: str, payloads: tuple[str, ...] | list[str]) -> list[dict]:
    return [measure(base_url, payload) for payload in payloads]


if __name__ == "__main__":
    if len(sys.argv) != 1:
        raise SystemExit("probe accepts no target argument; configure LAB_PORT in .env")
    configured = load_lab_config()
    for row in probe(configured["base_url"], ["baseline", "probe:F", "probe:X"]):
        print(row)
