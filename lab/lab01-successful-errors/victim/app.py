# challenge-flask/app.py
import os

from flask import Flask, request, render_template_string

app = Flask(__name__)
os.environ['FLAG_TASK4'] = 'FLAG{BYPASS_F1lt3r_Und3rsc0r3_Enc0d1ng}'

# ── SSTI không filter ───────────────────────────────────────
@app.route('/render')
def render_page():
    content = request.args.get('content', '')
    try:
        result = render_template_string(content)
        return f'<pre>Update dữ liệu thành công</pre>'
    except Exception as e:
        return f'<pre>Error: {str(e)}</pre>', 500

# ── Task 3 (Bypass): có blacklist đơn giản ────────────────────────────────────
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

    import hmac as _hmac, hashlib as _hashlib
    secret  = "lab01-ssti-2026"
    mssv    = os.environ.get("MSSV", "DEFAULT")
    expected = "FLAG{" + _hmac.new(
        secret.encode(),
        f"{mssv}:{task}".encode(),
        _hashlib.sha256
    ).hexdigest()[:16].upper() + "}"

    if submitted == expected:
        scores = {"task2": 30, "task3": 30, "task4": 25}
        pts = scores.get(task, 0)
        return f'<pre>✅ CORRECT — {task}: +{pts}đ</pre>'
    else:
        return f'<pre>❌ WRONG flag for {task}</pre>', 403
# ── Trang chủ ───────────────────────────────────────────────────────────────
@app.route('/')
def index():
    return '''
<!DOCTYPE html>
<html lang="vi">
<head>
    <meta charset="UTF-8">
    <title>Lab 01 - Successful Errors</title>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>Lab 01: Successful Errors <span class="badge">v1.0</span></h1>
            <p>Nghiên cứu kỹ thuật New Code Injection & SSTI trong bối cảnh Blind.</p>
        </div>

        <div class="card">
            <h3>Phase I: Identification & Escalation <span class="points">(75 Points)</span></h3>
            <p><strong>Target Endpoint:</strong> <code>GET /render?content=</code></p>
            <ul>
                <li><strong>Task 1 — Fingerprinting (15đ):</strong> Sử dụng kỹ thuật "Successful Errors" để xác định chính xác Template Engine thông qua Error Messages.</li>
                <li><strong>Task 2 — Data Exfiltration & RCE (60đ):</strong>
                    <br>- Khai thác SSTI để trích xuất <code>/app/secret/flag_task2.txt</code>.
                    <br>- Leo thang lên RCE để đọc <code>/tmp/flag_rce.txt</code>.
                </li>
            </ul>
        </div>

        <div class="card">
            <h3>Phase II: Advanced Bypass & Defense <span class="points">(25 Points)</span></h3>
            <p><strong>Target Endpoint:</strong> <code>GET /safe-render?content=</code></p>
            <ul>
                <li><strong>Blacklist Analysis:</strong> Hệ thống đã áp dụng bộ lọc từ khóa nguy hiểm như <code>_</code>, <code>os</code>, <code>popen</code>...</li>
                <li><strong>Bypass Challenge:</strong> Sử dụng Object traversal, Hex encoding hoặc Attribute filters để đọc biến môi trường <code>FLAG_TASK4</code>.</li>
                <li><strong>Scientific Report:</strong> Đề xuất phương án fix triệt để thay vì dùng Blacklist.</li>
            </ul>
        </div>

        <div class="card">
            <h3>Flag Submission</h3>
            <p>Sau khi tìm được flag, submit tại endpoint sau để xác nhận điểm:</p>
            <table border="1" cellpadding="6" cellspacing="0">
                <thead>
                    <tr>
                        <th>Task</th>
                        <th>Endpoint</th>
                        <th>Điểm</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>Task 2 — SSTI</td>
                        <td><code>GET /check/task2?flag=FLAG{...}</code></td>
                        <td>30đ</td>
                    </tr>
                    <tr>
                        <td>Task 3 — RCE</td>
                        <td><code>GET /check/task3?flag=FLAG{...}</code></td>
                        <td>30đ</td>
                    </tr>
                    <tr>
                        <td>Task 4 — Bypass</td>
                        <td><code>GET /check/task4?flag=FLAG{...}</code></td>
                        <td>25đ</td>
                    </tr>
                </tbody>
            </table>
            <br>
            <p><strong>Ví dụ:</strong></p>
            <code>curl "http://localhost:5000/check/task2?flag=FLAG{ABCD1234EFGH5678}"</code>
            <br><br>
            <p><em>⚠️ Task 1 không có flag — nộp screenshot error message trong worksheet để lấy 15đ.</em></p>
        </div>

    </div>
</body>
</html>
'''
if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
