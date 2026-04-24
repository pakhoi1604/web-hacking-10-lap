from flask import Flask, redirect, request

app = Flask(__name__)

REDIRECT_CODES = [302, 303, 304, 305, 306, 307, 308, 302, 303, 307]

@app.route("/loop")
def loop():
    count = int(request.args.get("count", 0))
    target = request.args.get("target", "/")

    if count >= 10:
        final_url = f"http://169.254.169.254/latest/meta-data{target}"
        return redirect(final_url, code=302)

    code = REDIRECT_CODES[count]
    next_url = f"/loop?count={count + 1}&target={target}"
    return redirect(next_url, code=code)

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000)
