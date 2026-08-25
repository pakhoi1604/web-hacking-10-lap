import json
from datetime import datetime, timezone
import time
import uuid

import pytest

from runner.run import regression_lock, validate_fresh_summary, write_json


IMAGE_ID = "sha256:" + ("a" * 64)


def observation(payload="probe:F", status=200, length=18):
    return {
        "requestId": str(uuid.uuid4()), "payload": payload, "status": status,
        "length": length, "ms": 1.0,
    }


def complete_summary(run_id, target="insecure", timestamp=None):
    if target == "secure":
        separated = False
        attacks = [
            observation("probe:F", 400, 18),
            observation("probe:X", 400, 18),
        ]
    else:
        separated = True
        attacks = [
            observation(),
            observation("probe:X", 404, 19),
        ]
    flags = {
        "separated": separated, "attackSemantics": True, "positiveControl": True,
        "negativeControl": True, "groundTruth": True,
    }
    return {
        "schemaVersion": 1,
        "timestamp": timestamp or datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "runId": run_id,
        "target": target,
        "attackerObservations": attacks,
        "controls": {
            "positive": observation("hello-student", 200, 25),
            "negative": [observation("baseline", 200, 24), observation("baseline", 200, 24)],
        },
        "environment": {
            "imageIdentity": {
                "mode": target,
                "images": [{
                    "id": IMAGE_ID,
                    "repository": f"lab00-template-{target}",
                    "tag": "latest",
                    "platform": "linux/amd64",
                }],
            },
        },
        "groundTruthEvidence": f"evidence/{target}/ground-truth.json",
        "expected": flags,
        "observed": flags.copy(),
        "pass": True,
    }


def write_ground_truth(root, run_id, target="insecure", timestamp=None):
    checks = [
        {
            "kind": "required", "caseId": "matching-guess",
            "event": "probe_rejected" if target == "secure" else "secret_prefix_checked",
            "matched": None if target == "secure" else True,
            "pass": True,
        },
        {
            "kind": "required", "caseId": "non-matching-guess",
            "event": "probe_rejected" if target == "secure" else "secret_prefix_checked",
            "matched": None if target == "secure" else False,
            "pass": True,
        },
        {
            "kind": "required", "caseId": "valid-render",
            "event": "valid_render", "matched": None, "pass": True,
        },
        {
            "kind": "required", "caseId": "ordinary-input",
            "event": "valid_render", "matched": None, "pass": True,
        },
        {
            "kind": "required", "caseId": "ordinary-input",
            "event": "valid_render", "matched": None, "pass": True,
        },
    ]
    if target == "secure":
        checks.extend([
            {
                "kind": "forbidden", "caseId": "matching-guess",
                "event": "secret_prefix_checked", "matched": None, "pass": True,
            },
            {
                "kind": "forbidden", "caseId": "non-matching-guess",
                "event": "secret_prefix_checked", "matched": None, "pass": True,
            },
        ])
    payload = {
        "schemaVersion": 1,
        "timestamp": timestamp or datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "runId": run_id,
        "target": target,
        "checks": checks,
        "pass": True,
    }
    write_json(root / f"evidence/{target}/ground-truth.json", payload)


def summary_path(root, target="insecure"):
    path = root / f"evidence/{target}/summary.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    return path


def test_complete_fresh_summary_is_accepted(monkeypatch, tmp_path):
    run_id = str(uuid.uuid4())
    monkeypatch.setattr("runner.run.ROOT", tmp_path)
    write_ground_truth(tmp_path, run_id)
    path = summary_path(tmp_path)
    write_json(path, complete_summary(run_id))
    assert validate_fresh_summary(path, run_id, time.time(), "insecure")["pass"] is True


@pytest.mark.parametrize("missing", [
    "schemaVersion", "target", "expected", "observed", "controls", "environment",
])
def test_incomplete_summary_fails_closed(monkeypatch, tmp_path, missing):
    run_id = str(uuid.uuid4())
    monkeypatch.setattr("runner.run.ROOT", tmp_path)
    write_ground_truth(tmp_path, run_id)
    payload = complete_summary(run_id)
    payload.pop(missing)
    path = summary_path(tmp_path)
    path.write_text(json.dumps(payload), encoding="utf-8")
    with pytest.raises(ValueError, match="invalid evidence schema"):
        validate_fresh_summary(path, run_id, time.time())


def test_non_boolean_observed_value_fails_closed(monkeypatch, tmp_path):
    run_id = str(uuid.uuid4())
    monkeypatch.setattr("runner.run.ROOT", tmp_path)
    write_ground_truth(tmp_path, run_id)
    payload = complete_summary(run_id)
    payload["observed"]["groundTruth"] = 1
    path = summary_path(tmp_path)
    path.write_text(json.dumps(payload), encoding="utf-8")
    with pytest.raises(ValueError, match="invalid evidence observed"):
        validate_fresh_summary(path, run_id, time.time())


def test_foreign_or_far_future_evidence_fails_closed(monkeypatch, tmp_path):
    run_id = str(uuid.uuid4())
    monkeypatch.setattr("runner.run.ROOT", tmp_path)
    write_ground_truth(tmp_path, run_id)
    path = summary_path(tmp_path)
    write_json(path, complete_summary(run_id, timestamp="2099-01-01T00:00:00Z"))
    with pytest.raises(ValueError, match="stale evidence"):
        validate_fresh_summary(path, run_id, time.time())
    write_json(path, complete_summary(run_id))
    with pytest.raises(ValueError, match="stale evidence"):
        validate_fresh_summary(path, str(uuid.uuid4()), time.time())


def test_malformed_or_missing_timestamp_fails_closed(monkeypatch, tmp_path):
    run_id = str(uuid.uuid4())
    monkeypatch.setattr("runner.run.ROOT", tmp_path)
    write_ground_truth(tmp_path, run_id)
    payload = complete_summary(run_id)
    payload["timestamp"] = "not-a-date"
    path = summary_path(tmp_path)
    write_json(path, payload)
    with pytest.raises(ValueError, match="invalid evidence timestamp"):
        validate_fresh_summary(path, run_id, time.time())


def test_empty_image_identity_fails_closed(monkeypatch, tmp_path):
    run_id = str(uuid.uuid4())
    monkeypatch.setattr("runner.run.ROOT", tmp_path)
    write_ground_truth(tmp_path, run_id)
    payload = complete_summary(run_id)
    payload["environment"]["imageIdentity"]["images"] = [{}]
    path = summary_path(tmp_path)
    write_json(path, payload)
    with pytest.raises(ValueError, match="invalid image identity"):
        validate_fresh_summary(path, run_id, time.time())


@pytest.mark.parametrize("image_id", [
    "sha256:x",
    "sha256:" + ("g" * 64),
    "sha256:" + ("A" * 64),
])
def test_malformed_image_digest_fails_closed(monkeypatch, tmp_path, image_id):
    run_id = str(uuid.uuid4())
    monkeypatch.setattr("runner.run.ROOT", tmp_path)
    write_ground_truth(tmp_path, run_id)
    payload = complete_summary(run_id)
    payload["environment"]["imageIdentity"]["images"][0]["id"] = image_id
    path = summary_path(tmp_path)
    write_json(path, payload)
    with pytest.raises(ValueError, match="invalid image identity"):
        validate_fresh_summary(path, run_id, time.time())


def test_missing_ground_truth_file_fails_closed(monkeypatch, tmp_path):
    run_id = str(uuid.uuid4())
    monkeypatch.setattr("runner.run.ROOT", tmp_path)
    path = summary_path(tmp_path)
    write_json(path, complete_summary(run_id))
    with pytest.raises(ValueError, match="missing ground-truth evidence"):
        validate_fresh_summary(path, run_id, time.time())


def test_secure_ground_truth_requires_forbidden_event_absence(monkeypatch, tmp_path):
    run_id = str(uuid.uuid4())
    monkeypatch.setattr("runner.run.ROOT", tmp_path)
    write_ground_truth(tmp_path, run_id, "secure")
    ground_truth = json.loads(
        (tmp_path / "evidence/secure/ground-truth.json").read_text(encoding="utf-8")
    )
    ground_truth["checks"] = [
        row for row in ground_truth["checks"] if row["kind"] != "forbidden"
    ]
    write_json(tmp_path / "evidence/secure/ground-truth.json", ground_truth)
    path = summary_path(tmp_path, "secure")
    write_json(path, complete_summary(run_id, "secure"))
    with pytest.raises(ValueError, match="invalid ground-truth checks"):
        validate_fresh_summary(path, run_id, time.time(), "secure")


def test_regression_lock_rejects_concurrent_writer(monkeypatch, tmp_path):
    monkeypatch.setattr("runner.run.EVIDENCE", tmp_path)
    with regression_lock():
        with pytest.raises(RuntimeError, match="another regression run"):
            with regression_lock():
                pass
