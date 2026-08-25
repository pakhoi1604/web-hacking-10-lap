import pytest

from attacker.probe import _validate_base_url, load_lab_config


def test_dotenv_is_loaded_and_process_environment_wins(tmp_path, monkeypatch):
    (tmp_path / ".env").write_text("LAB_ID=lab11-example\nLAB_PORT=8181\n", encoding="utf-8")
    monkeypatch.setenv("LAB_PORT", "8282")
    config = load_lab_config(tmp_path)
    assert config == {
        "lab_id": "lab11-example", "port": 8282, "base_url": "http://127.0.0.1:8282"
    }


@pytest.mark.parametrize("lab_id", ["Lab 11", "../lab", "", "UPPERCASE"])
def test_invalid_lab_id_is_rejected(tmp_path, monkeypatch, lab_id):
    monkeypatch.setenv("LAB_ID", lab_id)
    with pytest.raises(ValueError, match="LAB_ID"):
        load_lab_config(tmp_path)


@pytest.mark.parametrize("url", [
    "https://127.0.0.1:8080", "http://localhost:8080", "http://10.0.0.1:8080",
    "http://127.0.0.1:8080/path",
])
def test_probe_rejects_non_configured_loopback_shape(url):
    with pytest.raises(ValueError, match="127.0.0.1"):
        _validate_base_url(url)
