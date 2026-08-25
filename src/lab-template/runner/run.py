#!/usr/bin/env python3
"""Paired insecure/secure regression adapter for the template."""

from __future__ import annotations

from contextlib import contextmanager
from datetime import datetime, timezone
import fcntl
import json
import os
from pathlib import Path
import re
import socket
import subprocess
import sys
import tempfile
import time
import urllib.request
import uuid

ROOT = Path(__file__).resolve().parent.parent
EVIDENCE = ROOT / "evidence"
MAX_CLOCK_SKEW_SECONDS = 5
IMAGE_ID_PATTERN = re.compile(r"^sha256:[0-9a-f]{64}$")

sys.path.insert(0, str(ROOT / "attacker"))
sys.path.insert(0, str(ROOT / "tests"))

import probe  # noqa: E402
from attack_cases import (  # noqa: E402
    ATTACK_CASES,
    NEGATIVE_CONTROL,
    POSITIVE_CONTROL,
    TARGET_EXPECTATIONS,
)

BASE_FILES = ("docker-compose.yml",)
SECURE_FILES = ("docker-compose.yml", "docker-compose.secure.yml")


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def summary_envelope(run_id: str, lab_id: str) -> dict:
    return {"schemaVersion": 1, "timestamp": now_iso(), "runId": run_id, "lab": lab_id}


def run(command: list[str], check: bool = True) -> subprocess.CompletedProcess:
    result = subprocess.run(command, cwd=ROOT, text=True, capture_output=True)
    if check and result.returncode != 0:
        # Evidence is commit-eligible: never copy arbitrary tool output into it.
        raise RuntimeError(f"{command[0]} operation failed (exit {result.returncode})")
    return result


def compose(project: str, files: tuple[str, ...], *arguments: str,
            check: bool = True):
    command = ["docker", "compose", "-p", project]
    for file in files:
        command.extend(["-f", file])
    command.extend(arguments)
    return run(command, check=check)


def stop_stack(project: str) -> subprocess.CompletedProcess:
    return compose(project, BASE_FILES, "down", "-v", "--remove-orphans", check=False)


def ensure_port_available(port: int) -> None:
    with socket.socket() as candidate:
        try:
            candidate.bind(("127.0.0.1", port))
        except OSError as error:
            raise RuntimeError("configured LAB_PORT is unavailable") from error


def start_fresh(files: tuple[str, ...], config: dict) -> None:
    stop_stack(config["lab_id"])
    ensure_port_available(config["port"])
    compose(config["lab_id"], files, "up", "-d", "--build", "--force-recreate")
    wait_healthy(config["base_url"])


def wait_healthy(base_url: str, retries: int = 40) -> None:
    for _ in range(retries):
        try:
            with urllib.request.urlopen(f"{base_url}/healthz", timeout=2) as response:
                if response.status == 200:
                    return
        except Exception:
            time.sleep(1)
    raise RuntimeError("configured target did not become healthy")


def signature(observation: dict) -> dict:
    """Default oracle excludes timing; timing labs must replace this adapter."""
    return {"status": observation["status"], "length": observation["length"]}


def evaluate_observations(target: str, attacks: list[dict], positive: dict,
                          negative: list[dict], ground_truth_ok: bool) -> dict:
    contract = TARGET_EXPECTATIONS[target]
    actual_attacks = tuple(signature(row) for row in attacks)
    separated = len({(row["status"], row["length"]) for row in attacks}) > 1
    expected = {
        "separated": contract["separated"], "attackSemantics": True,
        "positiveControl": True, "negativeControl": True, "groundTruth": True,
    }
    observed = {
        "separated": separated,
        "attackSemantics": actual_attacks == contract["attack_signatures"],
        "positiveControl": signature(positive) == contract["positive_signature"],
        "negativeControl": all(
            signature(row) == contract["negative_signature"] for row in negative
        ),
        "groundTruth": ground_truth_ok,
    }
    return {"expected": expected, "observed": observed, "pass": observed == expected}


def write_json(path: Path, payload: dict) -> None:
    """Atomically replace JSON so readers never observe a partial verdict."""
    path.parent.mkdir(parents=True, exist_ok=True)
    handle = tempfile.NamedTemporaryFile(
        mode="w", encoding="utf-8", dir=path.parent, prefix=f".{path.name}.",
        suffix=".tmp", delete=False,
    )
    temporary = Path(handle.name)
    try:
        with handle:
            json.dump(payload, handle, ensure_ascii=False, indent=2)
            handle.write("\n")
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(temporary, path)
    finally:
        temporary.unlink(missing_ok=True)


def _timestamp(value: object) -> float:
    if not isinstance(value, str):
        raise ValueError("invalid evidence timestamp")
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError as error:
        raise ValueError("invalid evidence timestamp") from error
    if parsed.tzinfo is None:
        raise ValueError("invalid evidence timestamp")
    return parsed.timestamp()


def _is_observation(value: object) -> bool:
    if not isinstance(value, dict) or set(value) != {
        "requestId", "payload", "status", "length", "ms"
    }:
        return False
    return (
        isinstance(value["requestId"], str) and bool(value["requestId"])
        and isinstance(value["payload"], str)
        and isinstance(value["status"], int) and not isinstance(value["status"], bool)
        and isinstance(value["length"], int) and not isinstance(value["length"], bool)
        and value["length"] >= 0
        and isinstance(value["ms"], (int, float)) and not isinstance(value["ms"], bool)
        and value["ms"] >= 0
    )


def _is_image_row(value: object) -> bool:
    if not isinstance(value, dict) or set(value) != {
        "id", "repository", "tag", "platform"
    }:
        return False
    image_id = value["id"]
    return (
        isinstance(image_id, str)
        and IMAGE_ID_PATTERN.fullmatch(image_id) is not None
        and isinstance(value["repository"], str) and bool(value["repository"])
        and isinstance(value["tag"], str) and bool(value["tag"])
        and isinstance(value["platform"], str) and bool(value["platform"])
    )


def _expected_ground_truth_checks(target: str) -> list[dict]:
    contract = TARGET_EXPECTATIONS[target]
    checks = []
    case_ids = [case["id"] for case in ATTACK_CASES]
    case_ids.append(POSITIVE_CONTROL["id"])
    case_ids.extend([NEGATIVE_CONTROL["id"], NEGATIVE_CONTROL["id"]])
    for case_id in case_ids:
        event, matched = contract["ground_truth"][case_id]
        checks.append({
            "kind": "required", "caseId": case_id, "event": event, "matched": matched,
        })
    for case in ATTACK_CASES:
        case_id = case["id"]
        if case_id not in contract.get("forbidden_ground_truth", {}):
            continue
        event, matched = contract["forbidden_ground_truth"][case_id]
        checks.append({
            "kind": "forbidden", "caseId": case_id, "event": event, "matched": matched,
        })
    return checks


def validate_ground_truth(pointer: str, summary: dict, not_before: float) -> dict:
    expected_pointer = f"evidence/{summary['target']}/ground-truth.json"
    if pointer != expected_pointer:
        raise ValueError("invalid ground-truth pointer")
    path = ROOT / pointer
    try:
        ground_truth = json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError as error:
        raise ValueError("missing ground-truth evidence") from error
    required = {"schemaVersion", "timestamp", "runId", "target", "checks", "pass"}
    if not isinstance(ground_truth, dict) or set(ground_truth) != required:
        raise ValueError("invalid ground-truth evidence")
    stamp = _timestamp(ground_truth["timestamp"])
    if ground_truth["schemaVersion"] != 1 \
            or ground_truth["runId"] != summary["runId"] \
            or ground_truth["target"] != summary["target"] \
            or stamp < not_before - MAX_CLOCK_SKEW_SECONDS \
            or stamp > time.time() + MAX_CLOCK_SKEW_SECONDS:
        raise ValueError("invalid ground-truth evidence")
    expected_checks = _expected_ground_truth_checks(summary["target"])
    checks = ground_truth["checks"]
    if not isinstance(checks, list) or len(checks) != len(expected_checks):
        raise ValueError("invalid ground-truth checks")
    for row, expected in zip(checks, expected_checks):
        if not isinstance(row, dict) or set(row) != {
            "kind", "caseId", "event", "matched", "pass"
        }:
            raise ValueError("invalid ground-truth checks")
        if row != {**expected, "pass": True}:
            raise ValueError("invalid ground-truth checks")
    if ground_truth["pass"] is not True:
        raise ValueError("invalid ground-truth evidence")
    return ground_truth


def validate_fresh_summary(path: Path, run_id: str, not_before: float,
                           target: str | None = None) -> dict:
    summary = json.loads(path.read_text(encoding="utf-8"))
    required = {
        "schemaVersion", "timestamp", "runId", "target", "attackerObservations",
        "controls", "environment", "groundTruthEvidence", "expected", "observed", "pass",
    }
    if not isinstance(summary, dict) or set(summary) != required:
        raise ValueError("invalid evidence schema")
    stamp = _timestamp(summary["timestamp"])
    if summary["schemaVersion"] != 1 or summary["runId"] != run_id:
        raise ValueError("stale evidence")
    try:
        uuid.UUID(summary["runId"])
    except (AttributeError, TypeError, ValueError) as error:
        raise ValueError("invalid evidence runId") from error
    if stamp < not_before - MAX_CLOCK_SKEW_SECONDS \
            or stamp > time.time() + MAX_CLOCK_SKEW_SECONDS:
        raise ValueError("stale evidence")
    if target is not None and summary["target"] != target:
        raise ValueError("invalid evidence target")
    if summary["target"] not in TARGET_EXPECTATIONS:
        raise ValueError("invalid evidence target")
    attacks = summary["attackerObservations"]
    if not isinstance(attacks, list) or len(attacks) != len(ATTACK_CASES) \
            or not all(_is_observation(row) for row in attacks):
        raise ValueError("invalid attacker observations")
    if [row["payload"] for row in attacks] != [case["payload"] for case in ATTACK_CASES]:
        raise ValueError("invalid attacker observations")
    controls = summary["controls"]
    if not isinstance(controls, dict) or set(controls) != {"positive", "negative"} \
            or not _is_observation(controls["positive"]) \
            or not isinstance(controls["negative"], list) \
            or len(controls["negative"]) != 2 \
            or not all(_is_observation(row) for row in controls["negative"]):
        raise ValueError("invalid evidence controls")
    if controls["positive"]["payload"] != POSITIVE_CONTROL["payload"] \
            or any(row["payload"] != NEGATIVE_CONTROL["payload"]
                   for row in controls["negative"]):
        raise ValueError("invalid evidence controls")
    boolean_shape = {
        "separated", "attackSemantics", "positiveControl", "negativeControl", "groundTruth"
    }
    for name in ("expected", "observed"):
        value = summary[name]
        if not isinstance(value, dict) or set(value) != boolean_shape \
                or not all(isinstance(item, bool) for item in value.values()):
            raise ValueError(f"invalid evidence {name}")
    identity = summary["environment"]
    if not isinstance(identity, dict) or set(identity) != {"imageIdentity"}:
        raise ValueError("invalid evidence environment")
    image_identity = identity["imageIdentity"]
    if not isinstance(image_identity, dict) \
            or image_identity.get("mode") != summary["target"] \
            or not isinstance(image_identity.get("images"), list) \
            or not image_identity["images"] \
            or not all(_is_image_row(row) for row in image_identity["images"]):
        raise ValueError("invalid image identity")
    pointer = summary["groundTruthEvidence"]
    if not isinstance(pointer, str):
        raise ValueError("invalid ground-truth pointer")
    ground_truth = validate_ground_truth(pointer, summary, not_before)
    if not isinstance(summary["pass"], bool):
        raise ValueError("invalid evidence pass")
    contract = TARGET_EXPECTATIONS[summary["target"]]
    expected = {
        "separated": contract["separated"], "attackSemantics": True,
        "positiveControl": True, "negativeControl": True, "groundTruth": True,
    }
    recomputed = evaluate_observations(
        summary["target"], attacks, controls["positive"], controls["negative"],
        ground_truth["pass"],
    )
    if summary["expected"] != expected \
            or summary["observed"] != recomputed["observed"] \
            or summary["pass"] != recomputed["pass"]:
        raise ValueError("invalid evidence verdict")
    return summary


def normalize_image_row(row: dict) -> dict:
    if not isinstance(row, dict):
        raise RuntimeError("compose image identity is invalid")
    normalized = {
        "id": row.get("ID", ""),
        "repository": row.get("Repository", ""),
        "tag": row.get("Tag", ""),
        "platform": row.get("Platform", "unknown"),
    }
    if not _is_image_row(normalized):
        raise RuntimeError("compose image identity is invalid")
    return normalized


def collect_image_identity(files: tuple[str, ...], target: str, project: str) -> dict:
    result = compose(project, files, "images", "--format", "json", check=True)
    rows = []
    for line in result.stdout.splitlines():
        if line.strip():
            parsed = json.loads(line)
            values = parsed if isinstance(parsed, list) else [parsed]
            rows.extend(normalize_image_row(row) for row in values)
    if not rows:
        raise RuntimeError("compose image identity is empty")
    return {"mode": target, "images": rows}


def collect_ground_truth(files: tuple[str, ...], target: str,
                         observations: dict, run_id: str, project: str) -> bool:
    lookup = {}
    for case, row in zip(ATTACK_CASES, observations["attacks"]):
        lookup[row["requestId"]] = case["id"]
    lookup[observations["positive"]["requestId"]] = POSITIVE_CONTROL["id"]
    for row in observations["negative"]:
        lookup[row["requestId"]] = NEGATIVE_CONTROL["id"]

    reader = (
        "import json,sys; wanted=set(json.loads(sys.argv[1])); "
        "rows=[json.loads(x) for x in open('/var/log/lab/lab.jsonl') if x.strip()]; "
        "print(json.dumps([r for r in rows if r.get('rid') in wanted]))"
    )
    result = compose(
        project, files, "exec", "-T", "victim", "python", "-c", reader,
        json.dumps(list(lookup)), check=True,
    )
    rows = json.loads(result.stdout)
    checks = []
    contract = TARGET_EXPECTATIONS[target]
    expected = contract["ground_truth"]
    for request_id, case_id in lookup.items():
        event, matched = expected[case_id]
        candidates = [row for row in rows if row.get("rid") == request_id
                      and row.get("event") == event]
        passed = bool(candidates) and (
            matched is None or any(row.get("matched") is matched for row in candidates)
        )
        checks.append({
            "kind": "required", "caseId": case_id, "event": event,
            "matched": matched, "pass": passed,
        })
    for request_id, case_id in lookup.items():
        if case_id not in contract.get("forbidden_ground_truth", {}):
            continue
        event, matched = contract["forbidden_ground_truth"][case_id]
        candidates = [row for row in rows if row.get("rid") == request_id
                      and row.get("event") == event]
        if matched is not None:
            candidates = [row for row in candidates if row.get("matched") is matched]
        checks.append({
            "kind": "forbidden", "caseId": case_id, "event": event,
            "matched": matched, "pass": not candidates,
        })
    payload = {
        "schemaVersion": 1, "timestamp": now_iso(), "runId": run_id,
        "target": target, "checks": checks, "pass": all(row["pass"] for row in checks),
    }
    write_json(EVIDENCE / target / "ground-truth.json", payload)
    return payload["pass"]


def run_target(target: str, files: tuple[str, ...], run_id: str,
               not_before: float, config: dict) -> dict:
    start_fresh(files, config)
    image_identity = collect_image_identity(files, target, config["lab_id"])
    attacks = probe.probe(config["base_url"], [case["payload"] for case in ATTACK_CASES])
    positive = probe.measure(config["base_url"], POSITIVE_CONTROL["payload"])
    negative = [probe.measure(config["base_url"], NEGATIVE_CONTROL["payload"]) for _ in range(2)]
    observations = {"attacks": attacks, "positive": positive, "negative": negative}
    ground_truth_ok = collect_ground_truth(
        files, target, observations, run_id, config["lab_id"],
    )
    verdict = evaluate_observations(target, attacks, positive, negative, ground_truth_ok)
    summary = {
        "schemaVersion": 1, "timestamp": now_iso(), "runId": run_id, "target": target,
        "attackerObservations": attacks,
        "controls": {"positive": positive, "negative": negative},
        "environment": {"imageIdentity": image_identity},
        "groundTruthEvidence": f"evidence/{target}/ground-truth.json",
        **verdict,
    }
    path = EVIDENCE / target / "summary.json"
    write_json(path, summary)
    return validate_fresh_summary(path, run_id, not_before, target)


@contextmanager
def regression_lock():
    path = EVIDENCE / "regression" / ".lock"
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("a+", encoding="utf-8") as lock:
        try:
            fcntl.flock(lock.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError as error:
            raise RuntimeError("another regression run is active") from error
        try:
            yield
        finally:
            fcntl.flock(lock.fileno(), fcntl.LOCK_UN)


def execute(config: dict) -> dict:
    run_id = str(uuid.uuid4())
    started = time.time()
    output = EVIDENCE / "regression" / "summary.json"
    summary = {
        **summary_envelope(run_id, config["lab_id"]),
        "environment": {"python": sys.version.split()[0], "targets": []},
        "matrix": [], "controls": {"positive": [], "negative": []},
        "pass": False, "error": "regression did not complete",
    }
    try:
        for target, files in (("insecure", BASE_FILES), ("secure", SECURE_FILES)):
            row = run_target(target, files, run_id, started, config)
            summary["matrix"].append({
                "target": target, "expected": row["expected"],
                "observed": row["observed"], "pass": row["pass"],
            })
            summary["controls"]["positive"].append(row["controls"]["positive"])
            summary["controls"]["negative"].append(row["controls"]["negative"])
            summary["environment"]["targets"].append(row["environment"]["imageIdentity"])
        summary["pass"] = all(row["pass"] for row in summary["matrix"])
        summary.pop("error", None)
    except Exception as error:
        summary["error"] = str(error)
    finally:
        cleanup = stop_stack(config["lab_id"])
        if cleanup.returncode != 0:
            summary["pass"] = False
            if "error" in summary:
                summary["error"] = f"{summary['error']}; stack cleanup failed"
            else:
                summary["error"] = "stack cleanup failed"
        summary["timestamp"] = now_iso()
        write_json(output, summary)
    return summary


def main() -> int:
    try:
        config = probe.load_lab_config(ROOT)
        with regression_lock():
            summary = execute(config)
    except (RuntimeError, ValueError) as error:
        print(str(error), file=sys.stderr)
        return 1
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    return 0 if summary["pass"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
