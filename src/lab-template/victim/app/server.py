"""Default vulnerable adapter: a fake secret affects an HTTP observable."""

import json
import os
import time

from flask import Flask, request, Response

app = Flask(__name__)
MODE = os.environ.get("MODE", "insecure")
FAKE_SECRET = "FLAG{fake-secret-for-oracle-only}"
LOG = "/var/log/lab/lab.jsonl"


def audit(event, **fields):
    """Ghi ground-truth log; observer đọc, attacker thì không."""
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

    # Default teaching oracle. Replace this branch with the mechanism studied
    # by the new lab, while keeping probes fixed and targets fake/local-only.
    if payload.startswith("probe:"):
        guess = payload.removeprefix("probe:")
        matched = bool(guess) and FAKE_SECRET.startswith(guess)
        audit("secret_prefix_checked", matched=matched)
        if matched:
            return Response("candidate matched\n", status=200)
        return Response("candidate rejected\n", status=404)

    # Positive control: legitimate behavior must survive the defense.
    audit("valid_render", input_len=len(payload))
    return Response(f"rendered input length={len(payload)}\n", status=200)


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000)  # reachable only inside the lab network
