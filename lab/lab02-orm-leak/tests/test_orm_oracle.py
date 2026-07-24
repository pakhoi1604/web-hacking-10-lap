"""
Fast unit + static regression tests for the lab02 M3 harness. No Docker: the
behavioral tests drive the oracle against an in-process stub HTTP server, and the
static tests assert the structural commitments that keep the lab at M3.

Run via: ./script.sh check   (pytest -m "not integration")
"""
import json
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

import httpx
import pytest

from orm_oracle import extract_secret, probe_field_blocked

LAB_ROOT = Path(__file__).resolve().parent.parent


# ── In-process stub victim/defense ────────────────────────────────────────────

def make_handler(secrets, blocked_fields):
    """secrets: {field_base: secret_str} with startswith semantics.
    blocked_fields: set of field_base names the stub answers 403 for."""

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass  # keep test output clean

        def do_GET(self):
            query = parse_qs(urlparse(self.path).query)
            field = query.get("filter_field", [""])[0]
            value = query.get("filter_value", [""])[0]
            base = field.removesuffix("__startswith")

            if base in blocked_fields:
                self._json(403, {"error": "Filter field not allowed."})
                return

            secret = secrets.get(base)
            hit = secret is not None and secret.startswith(value)
            self._json(200, [{"id": 1, "author": {"id": 1, "username": "alice"}}] if hit else [])

        def _json(self, status, payload):
            body = json.dumps(payload).encode()
            self.send_response(status)
            self.send_header("content-type", "application/json")
            self.send_header("content-length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

    return Handler


def serve(secrets, blocked_fields=frozenset()):
    server = ThreadingHTTPServer(("127.0.0.1", 0), make_handler(secrets, blocked_fields))
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server


@pytest.fixture
def leaky_server():
    server = serve({"author__password_hash": "pre.FLAG{unit_test_flag}.post"})
    yield f"http://127.0.0.1:{server.server_address[1]}"
    server.shutdown()


@pytest.fixture
def blocked_server():
    server = serve({"author__password_hash": "pre.FLAG{unit_test_flag}.post"},
                   blocked_fields={"author__password_hash"})
    yield f"http://127.0.0.1:{server.server_address[1]}"
    server.shutdown()


# ── Behavioral: the boolean-oracle extractor ──────────────────────────────────

def test_extract_secret_reconstructs_the_flag_via_boolean_oracle(leaky_server):
    with httpx.Client(timeout=5) as client:
        extracted = extract_secret(client, leaky_server, "author__password_hash")
    assert "FLAG{unit_test_flag}" in extracted


def test_extract_secret_yields_nothing_when_the_field_is_blocked(blocked_server):
    with httpx.Client(timeout=5) as client:
        extracted = extract_secret(client, blocked_server, "author__password_hash")
    assert extracted == ""


def test_probe_field_blocked_true_on_403_false_on_200(leaky_server, blocked_server):
    with httpx.Client(timeout=5) as client:
        assert probe_field_blocked(client, blocked_server, "author__password_hash") is True
        assert probe_field_blocked(client, leaky_server, "author__password_hash") is False


# ── Static: structural commitments that keep the lab at M3 ─────────────────────

def read(rel):
    return (LAB_ROOT / rel).read_text()


def test_compose_binds_only_localhost_on_split_ports():
    base = read("docker-compose.yml")
    secure = read("docker-compose.secure.yml")
    assert "127.0.0.1:5002:8000" in base
    assert "127.0.0.1:5003:8000" in secure
    assert '"5002:8000"' not in base and '"5003:8000"' not in secure  # no all-interface bind


def test_both_targets_declare_an_app_healthcheck():
    assert "healthcheck:" in read("docker-compose.yml")
    assert "healthcheck:" in read("docker-compose.secure.yml")


def test_defense_whitelists_and_dropped_the_timing_oracle():
    defense = read("defense/userapi/views.py")
    assert "ALLOWED_FILTER_FIELDS" in defense
    assert "pg_sleep(" not in defense  # the call is gone (comments may still mention it)
    # the sensitive columns must never be filterable on the secure build
    assert "password_hash" not in defense
    assert "reset_token" not in defense


def test_victim_keeps_the_oracle_without_a_whitelist():
    victim = read("victim/userapi/views.py")
    assert "pg_sleep(" in victim
    assert "ALLOWED_FILTER_FIELDS" not in victim


def test_fuzzing_poc_is_guarded_against_import_execution():
    assert 'if __name__ == "__main__"' in read("tests/fuzzing.py")


def test_script_exposes_the_m3_subcommands():
    script = read("script.sh")
    for needle in ("regress)", "run-secure)", "up-secure)", "wait_for()", "test|check)"):
        assert needle in script, needle
