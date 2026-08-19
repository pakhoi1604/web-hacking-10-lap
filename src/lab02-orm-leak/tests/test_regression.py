"""
M3 regression gate for lab02 (equivalent to lab01's regression.mjs), as a pytest
integration test. Brings up the insecure victim and the secure defense in turn,
runs the ORM-leak oracle against each, and asserts the differential: the victim
leaks a seeded flag, the defense does not.

Reads each verdict from the on-disk summary.json and requires a fresh timestamp
so a stale summary from a prior run cannot false-pass. Writes an aggregate
evidence/regression/summary.json. Marked `integration` so `check` can exclude it.

Run via: ./script.sh regress
"""
import json
import subprocess
import time
from datetime import datetime, timezone
from pathlib import Path

import httpx
import pytest

from orm_oracle import run_target

LAB_ROOT = Path(__file__).resolve().parent.parent

# target → compose file, host URL, expected leak outcome.
MATRIX = [
    {"target": "insecure", "compose": "docker-compose.yml", "base": "http://127.0.0.1:5002", "expect": True},
    {"target": "secure", "compose": "docker-compose.secure.yml", "base": "http://127.0.0.1:5003", "expect": False},
]


def _compose(compose_file, *args):
    subprocess.run(["docker", "compose", "-f", compose_file, *args], cwd=LAB_ROOT, check=False)


def _wait_healthy(base_url, retries=45):
    for _ in range(retries):
        try:
            if httpx.get(base_url + "/api/health/", timeout=3).status_code == 200:
                return
        except httpx.HTTPError:
            pass
        time.sleep(2)
    raise RuntimeError(f"target did not become healthy: {base_url}")


def _read_fresh_summary(path, not_before):
    """Reject a summary whose timestamp predates this run (stale evidence)."""
    data = json.loads(Path(path).read_text())
    stamp = datetime.fromisoformat(data["timestamp"])
    if stamp < not_before:
        raise AssertionError(f"stale summary at {path} (timestamp={data['timestamp']} < run_start)")
    return data


def _passes(target, summary):
    """Per-target contract. Insecure must leak BOTH flags (each teaches a distinct
    hop: 1-hop password_hash + 2-hop reset_token), so a broken 2-hop path fails the
    gate instead of hiding behind the 1-hop leak. Secure must leak nothing AND
    actively block the sensitive field."""
    verdicts = summary["verdicts"]
    if target == "insecure":
        return verdicts["flag1Leaked"] and verdicts["flag2Leaked"]
    return (not summary["leaked"]) and verdicts["fieldBlocked"]


def _run_one(entry):
    run_start = datetime.now(timezone.utc)
    _compose(entry["compose"], "down", "-v", "--remove-orphans")
    _compose(entry["compose"], "up", "-d", "--build")
    try:
        _wait_healthy(entry["base"])
        run_target(entry["base"], entry["target"], f"evidence/{entry['target']}")
        summary = _read_fresh_summary(LAB_ROOT / f"evidence/{entry['target']}/summary.json", run_start)
        return {
            "target": entry["target"],
            "expect": entry["expect"],
            "leaked": summary["leaked"],
            "verdicts": summary["verdicts"],
            "pass": _passes(entry["target"], summary),
        }
    finally:
        _compose(entry["compose"], "down", "-v", "--remove-orphans")


@pytest.mark.integration
def test_orm_leak_differential():
    results = [_run_one(entry) for entry in MATRIX]
    passed = all(result["pass"] for result in results)

    out_dir = LAB_ROOT / "evidence/regression"
    out_dir.mkdir(parents=True, exist_ok=True)
    aggregate = {"timestamp": datetime.now(timezone.utc).isoformat(), "matrix": results, "pass": passed}
    (out_dir / "summary.json").write_text(json.dumps(aggregate, indent=2) + "\n")
    print("\n" + json.dumps(aggregate, indent=2))

    assert passed, f"differential expectations not met: {results}"
