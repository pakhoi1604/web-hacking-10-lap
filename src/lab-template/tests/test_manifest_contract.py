ALLOWED_DEPLOYMENTS = {"core", "extension"}
ALLOWED_MATURITY = {"M0", "M1", "M2", "M3"}
ALLOWED_TOPOLOGIES = {"application", "browser", "proxy", "multi-parser", "external-platform"}
ALLOWED_STRATEGIES = {"overlay", "separate-stack", "version-pair", "external-profile"}


def test_manifest_separates_deployment_and_maturity(manifest):
    classification = manifest["classification"]
    assert classification["deployment"] in ALLOWED_DEPLOYMENTS
    assert classification["maturity_target"] in ALLOWED_MATURITY


def test_manifest_declares_replaceable_implementation(manifest):
    implementation = manifest["implementation"]
    assert implementation["topology"] in ALLOWED_TOPOLOGIES
    assert implementation["secure_strategy"] in ALLOWED_STRATEGIES


def test_manifest_declares_safety_and_evidence(manifest):
    assert manifest["safety"] == {
        "bind": "127.0.0.1",
        "fake_targets": True,
        "controlled_capability": True,
        "public_by_default": False,
        "observer_attacker_accessible": False,
    }
    assert manifest["evidence"]["regression"] == "evidence/regression/summary.json"
    assert [checkpoint["id"] for checkpoint in manifest["checkpoints"]] == ["CP1", "CP2", "CP3", "CP4"]


def test_manifest_declares_complete_lifecycle_contract(manifest):
    assert set(manifest["commands"]) == {
        "up", "down", "reset", "logs", "config", "secure", "test", "regression"
    }
    assert manifest["commands"]["logs"] == "./script.sh logs"
    assert manifest["commands"]["config"] == "./script.sh config"
