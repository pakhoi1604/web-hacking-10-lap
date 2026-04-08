# defense/app.py
from flask import Flask, request, render_template
import logging
import os

app = Flask(__name__)

# Logger ghi ra stderr → Docker thu thập qua stdout/stderr
logging.basicConfig(
    level=logging.WARNING,
    format='%(asctime)s [%(levelname)s] %(message)s'
)
logger = logging.getLogger(__name__)


# ── /render : dùng render_template + context variable, KHÔNG nhận raw template ──
@app.route('/render')
def render_page():
    content = request.args.get('content', '')
    try:
        # Safe: content được truyền vào như data, không phải template
        return render_template('render.html', content=content)
    except Exception as e:

        # Tách lỗi chi tiết ra log, tránh leak thông tin qua response
        logger.error('render_page error | ip=%s | content=%r | err=%s',
                     request.remote_addr, content, str(e))
        return '<pre>500 Internal Server Error</pre>', 500


# ── /safe-render : whitelist thay blacklist ───────────────────────────────────
ALLOWED_PATTERN = None  # không cho phép template expression nào từ user
@app.route('/safe-render')
def safe_render():
    content = request.args.get('content', '')
    try:
        # Safe: escape toàn bộ, render như plain text
        return render_template('safe_render.html', content=content)
    except Exception as e:
        logger.error('safe_render error | ip=%s | content=%r | err=%s',
                     request.remote_addr, content, str(e))
        return '<pre>500 Internal Server Error</pre>', 500


# ── Trang chủ ─────────────────────────────────────────────────────────────────
@app.route('/')
def index():
    return render_template('index.html')


if __name__ == '__main__':
    # debug=False trong production — không leak traceback
    app.run(host='0.0.0.0', port=5001, debug=False)
