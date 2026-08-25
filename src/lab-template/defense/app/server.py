"""Default defense adapter: remove the secret-dependent observable."""

import json
import os
import time

from flask import Flask, request, Response

app = Flask(__name__)
MODE = os.environ.get("MODE", "secure")
FAKE_SECRET = "FLAG{fake-secret-for-oracle-only}"
LOG = "/var/log/lab/lab.jsonl"


def audit(event, **fields):
    rec = {"ts": time.time(), "mode": MODE, "event": event,
           "rid": request.headers.get("X-Request-ID", "-"), **fields}
    os.makedirs(os.path.dirname(LOG), exist_ok=True)
    with open(LOG, "a") as f:
        f.write(json.dumps(rec, ensure_ascii=False) + "\n")


@app.get("/healthz")
def healthz():
    return {"ok": True, "mode": MODE}


@app.route("/render", methods=["GET", "POST"])
def render():
    payload = request.values.get("input", "")
    audit("request", input_len=len(payload))

    # Root-cause fix for the sample: probe input never reaches secret-dependent
    # logic. Both guesses converge to the same externally visible response.
    if payload.startswith("probe:"):
        audit("probe_rejected")
        return Response("probe unavailable\n", status=400)

    audit("valid_render", input_len=len(payload))
    return Response(f"rendered input length={len(payload)}\n", status=200)


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000)
