# challenge-flask/app.py
#
# Vị trí flag (tham chiếu cho guide/UI — KHÔNG đổi logic khai thác):
#   - Task 2 (SSTI):   /app/secret/flag_task2.txt
#   - Task 3 (RCE):    /flag_rce.txt   (ở thư mục root, KHÔNG phải trong /tmp)
#   - Task 4 (Bypass): biến môi trường FLAG_TASK4
import os

from flask import Flask, request, render_template_string

from flag_util import make_flag  # nguồn cờ duy nhất: exfil == cờ /check chấm

# static_folder='ui' → giao diện học tập (FE tĩnh) được victim (BE) serve tại /ui/*.
# FE gọi chính các endpoint khai thác dưới đây same-origin (localhost:5000).
app = Flask(__name__, static_folder='ui', static_url_path='/ui')
# Task 4 (Bypass) rò qua env; sinh theo MSSV để khớp /check.
os.environ['FLAG_TASK4'] = make_flag('task4')

# ── SSTI không filter ───────────────────────────────────────
@app.route('/render')
def render_page():
    content = request.args.get('content', '')
    try:
        result = render_template_string(content)
        return f'<pre>Update dữ liệu thành công</pre>'
    except Exception as e:
        return f'<pre>Error: {str(e)}</pre>', 500

# ── Task 4 (Bypass): có blacklist đơn giản ────────────────────────────────────
@app.route('/safe-render')
def safe_render():
    content = request.args.get('content', '')
    blacklist = ['_', 'os', 'system', 'popen', 'eval', 'exec',
                 'import', 'class', 'subclasses', 'globals']
    if any(b in content.lower() for b in blacklist):
        return '<h3>Blocked: Suspicious content detected!</h3>', 403
    try:
        result = render_template_string(content)
        return f'<pre>Update dữ liệu thành công</pre>'
    except Exception as e:
        return f'<pre>Error: {str(e)}</pre>', 500


@app.route('/check/<task>')
def check_flag(task):
    submitted = request.args.get('flag', '').strip()
    if not submitted:
        return '<pre>Usage: /check/task2?flag=FLAG{...}</pre>', 400

    if task not in ("task2", "task3", "task4"):
        return f'<pre>❌ WRONG flag for {task}</pre>', 403
    expected = make_flag(task)   # cùng hàm với cờ được plant → exfil == nộp

    if submitted == expected:
        scores = {"task2": 30, "task3": 30, "task4": 25}
        pts = scores.get(task, 0)
        return f'<pre>✅ CORRECT — {task}: +{pts}đ</pre>'
    else:
        return f'<pre>❌ WRONG flag for {task}</pre>', 403
# ── Trang chủ: serve giao diện học tập (FE tĩnh trong ui/) ────────────────────
@app.route('/')
def index():
    # send_static_file trả ui/index.html; các asset (/ui/*.css, /ui/*.js) được
    # Flask static handler phục vụ tự động. Endpoint khai thác giữ nguyên bên trên.
    return app.send_static_file('index.html')


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
