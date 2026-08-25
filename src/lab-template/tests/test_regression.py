from attack_cases import TARGET_EXPECTATIONS
from runner.run import compose, evaluate_observations


def row(status, length):
    return {"status": status, "length": length}


def test_insecure_requires_state_separation():
    result = evaluate_observations(
        "insecure", [row(200, 18), row(404, 19)], row(200, 25), [row(200, 24)] * 2,
        True,
    )
    assert result["observed"]["separated"] is TARGET_EXPECTATIONS["insecure"]["separated"]
    assert result["pass"] is True


def test_secure_requires_convergence_and_live_positive_flow():
    result = evaluate_observations(
        "secure", [row(400, 18), row(400, 18)], row(200, 25), [row(200, 24)] * 2,
        True,
    )
    assert result["observed"]["separated"] is TARGET_EXPECTATIONS["secure"]["separated"]
    assert result["pass"] is True


def test_dead_service_cannot_pass_as_a_defense():
    result = evaluate_observations(
        "secure", [row(503, 0), row(503, 0)], row(503, 0), [row(503, 0)] * 2,
        False,
    )
    assert result["observed"]["positiveControl"] is False
    assert result["pass"] is False


def test_blanket_static_200_cannot_pass_as_a_defense():
    static = row(200, 12)
    result = evaluate_observations("secure", [static, static], static, [static, static], True)
    assert result["observed"]["attackSemantics"] is False
    assert result["observed"]["positiveControl"] is False
    assert result["pass"] is False


def test_correct_http_signatures_still_require_root_cause_evidence():
    result = evaluate_observations(
        "secure", [row(400, 18), row(400, 18)], row(200, 25), [row(200, 24)] * 2,
        False,
    )
    assert result["observed"]["groundTruth"] is False
    assert result["pass"] is False


def test_compose_uses_explicit_validated_project_name(monkeypatch):
    captured = {}

    def fake_run(command, check=True):
        captured["command"] = command

        class Result:
            returncode = 0
            stdout = ""

        return Result()

    monkeypatch.setattr("runner.run.run", fake_run)
    compose("lab11-copy", ("docker-compose.yml",), "config")
    assert captured["command"][:4] == ["docker", "compose", "-p", "lab11-copy"]
