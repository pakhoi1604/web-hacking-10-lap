import os
from pathlib import Path
import shutil
import subprocess

import pytest


ROOT = Path(__file__).resolve().parent.parent


def make_launcher_fixture(tmp_path):
    for name in ("script.sh", "script.ps1"):
        shutil.copy2(ROOT / name, tmp_path / name)
    bin_dir = tmp_path / "bin"
    bin_dir.mkdir()
    docker_log = tmp_path / "docker.log"
    docker = bin_dir / "docker"
    docker.write_text(
        '#!/usr/bin/env bash\nprintf "%s\\n" "$*" >> "$DOCKER_LOG"\n',
        encoding="utf-8",
    )
    docker.chmod(0o755)
    env = os.environ.copy()
    env.pop("LAB_ID", None)
    env.pop("LAB_PORT", None)
    env["COMPOSE_PROJECT_NAME"] = "host-override"
    env["PATH"] = f"{bin_dir}{os.pathsep}{env['PATH']}"
    env["DOCKER_LOG"] = str(docker_log)
    return env, docker_log


def launcher_commands(tmp_path):
    commands = [["bash", str(tmp_path / "script.sh"), "config"]]
    pwsh = shutil.which("pwsh")
    if pwsh:
        commands.append([pwsh, "-NoProfile", "-File", str(tmp_path / "script.ps1"), "config"])
    return commands


@pytest.mark.parametrize("name,value", [
    ("LAB_ID", "../unsafe"),
    ("LAB_ID", "UPPERCASE"),
    ("LAB_PORT", "1023"),
    ("LAB_PORT", "65536"),
    ("LAB_PORT", "not-a-port"),
])
def test_launchers_reject_invalid_process_config_before_docker(tmp_path, name, value):
    env, docker_log = make_launcher_fixture(tmp_path)
    env[name] = value

    for command in launcher_commands(tmp_path):
        result = subprocess.run(command, env=env, text=True, capture_output=True, check=False)
        assert result.returncode == 64
        assert name in result.stderr
        assert not docker_log.exists()


def test_launchers_parse_dotenv_without_execution_and_process_environment_wins(tmp_path):
    env, docker_log = make_launcher_fixture(tmp_path)
    marker = tmp_path / "must-not-exist"
    (tmp_path / ".env").write_text(
        f"LAB_ID=invalid value\nLAB_PORT=80\nIGNORED=$(touch {marker})\n",
        encoding="utf-8",
    )
    env["LAB_ID"] = "lab11-override"
    env["LAB_PORT"] = "8181"

    for command in launcher_commands(tmp_path):
        result = subprocess.run(command, env=env, text=True, capture_output=True, check=False)
        assert result.returncode == 0, result.stderr

    assert not marker.exists()
    output = docker_log.read_text(encoding="utf-8")
    assert output.count("compose ") == 4
    assert output.count("compose -p lab11-override ") == 4


def test_launchers_accept_safe_defaults(tmp_path):
    env, docker_log = make_launcher_fixture(tmp_path)

    for command in launcher_commands(tmp_path):
        result = subprocess.run(command, env=env, text=True, capture_output=True, check=False)
        assert result.returncode == 0, result.stderr

    output = docker_log.read_text(encoding="utf-8")
    assert output.count("compose ") == 4
    assert output.count("compose -p lab00-template ") == 4
