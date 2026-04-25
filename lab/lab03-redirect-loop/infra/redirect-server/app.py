import base64
from urllib.parse import quote

from flask import Flask, jsonify, redirect, request

app = Flask(__name__)


def decode_target(value):
    if not value:
        return "http://example.com"

    padding = "=" * (-len(value) % 4)
    try:
        return base64.urlsafe_b64decode((value + padding).encode()).decode()
    except Exception:
        return value


@app.route("/redir", methods=["GET", "POST"])
def redir():
    if request.args.get("manifest") == "1":
        return jsonify(
            {
                "source": "partner-cdn",
                "items": [
                    {"title": "Demo Manga 01", "cover": "/covers/01.jpg"},
                    {"title": "Demo Manga 02", "cover": "/covers/02.jpg"},
                ],
            }
        )

    redirect_count = int(request.args.get("count", 0)) + 1
    stop_at = int(request.args.get("stopAt", 10))
    target = request.args.get("to", "")

    if redirect_count >= stop_at:
        return redirect(decode_target(target), code=302)

    status_code = 301 + redirect_count
    print(f"trying: {status_code}")

    return redirect(
        f"/redir?count={redirect_count}&stopAt={stop_at}&to={quote(target)}",
        code=status_code,
    )


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000)
