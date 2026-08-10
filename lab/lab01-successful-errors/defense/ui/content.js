// content.js — Nội dung sư phạm tĩnh cho stage Định vị / Hiểu / Vá.
// CHỈ chứa dữ liệu & chuỗi (không logic) để tách khỏi app.js/exploit.js/patch.js.
// Nguồn đối chiếu: guide.md và mã thật victim/app.py, defense/app.py.

// ── Định vị (Locate) ─────────────────────────────────────────────────────────
export const ENDPOINTS = [
    {
        method: 'GET',
        path: '/render?content=',
        tag: 'Không filter',
        tagClass: 'pill-red',
        desc: 'Nhận chuỗi người dùng và đưa thẳng vào render_template_string() — SSTI hoàn toàn không lọc. Đây là bề mặt tấn công cho Task 1–3.'
    },
    {
        method: 'GET',
        path: '/safe-render?content=',
        tag: 'Blacklist',
        tagClass: 'pill-amber',
        desc: 'Cùng lỗ hổng render_template_string() nhưng chặn từ khóa (_ , os, system, popen, eval, import, class, globals...). Bề mặt cho Task 4 (bypass).'
    }
];

// Bảng fingerprint: phân biệt Jinja2/Python với Twig/PHP qua toán tử đặc trưng.
export const FINGERPRINT_ROWS = [
    { payload: "{{ 7*'7' }}", status: '200', statusClass: 'pill-green',
      why: "Python cho phép nhân chuỗi → '7777777' (render OK). Server nuốt kết quả, chỉ trả 200 ngầm." },
    { payload: "{{ 7/'0' }}", status: '500', statusClass: 'pill-red',
      why: "Chia số cho chuỗi ném TypeError ở tầng Python → xác nhận backend là Python/Jinja2, không phải PHP/Twig." },
    { payload: '{{', status: '500', statusClass: 'pill-red',
      why: 'Mở ngoặc thiếu đóng → TemplateSyntaxError; str(e) lộ tên engine "jinja2" trong body lỗi.' }
];

// Trích đúng dòng mã lỗ hổng của victim/app.py (route /render) để highlight.
// Mỗi phần tử: {t: text, cls?: 'hl'|'bad'|'cmt'} — render an toàn bằng textContent.
export const LOCATE_CODE = [
    { t: "@app.route('/render')" },
    { t: 'def render_page():' },
    { t: "    content = request.args.get('content', '')" },
    { t: '    try:' },
    { t: '        result = render_template_string(content)', cls: 'bad' },  // nhận raw template
    { t: "        return f'<pre>Update dữ liệu thành công</pre>'" },
    { t: '    except Exception as e:' },
    { t: "        return f'<pre>Error: {str(e)}</pre>', 500", cls: 'bad' }   // kênh rò rỉ
];

// ── Hiểu (Understand) ────────────────────────────────────────────────────────
// Sơ đồ luồng oracle "successful error".
export const ORACLE_FLOW = [
    { title: 'Input attacker', code: "{{ [].index(<data>) }}" },
    { title: 'render_template_string', code: 'thực thi Jinja2' },
    { title: '.index() thất bại', code: 'ValueError' },
    { title: 'str(e) ghép data', code: "'<data> is not in list'" },
    { title: 'HTTP 500 body', code: 'rò rỉ ra client', leak: true }
];

export const UNDERSTAND_STEPS = [
    { n: 1, title: 'Blind: render luôn rỗng',
      body: 'Server không bao giờ echo kết quả render (luôn trả "Update thành công"). Không có kênh output trực tiếp → phải mượn kênh khác.' },
    { n: 2, title: 'Kênh lỗi = kênh truyền tin',
      body: 'Vì except dùng str(e), bất kỳ exception nào cũng nhét thông điệp (kèm dữ liệu) vào response 500. Đây là "successful error".' },
    { n: 3, title: 'Oracle [].index(data)',
      body: 'Gọi .index(X) trên list rỗng luôn ném ValueError: "X is not in list". X là dữ liệu ta muốn đọc (nội dung file, env...) → bị ép vào chuỗi lỗi.' },
    { n: 4, title: 'Leo thang RCE',
      body: 'Qua config.__class__...__globals__[\'os\'].popen(cmd).read() ta chạy lệnh hệ điều hành, rồi bọc kết quả trong .index() để rò rỉ.' }
];

// ── Vá (Patch): cặp diff before/after trích từ mã thật ───────────────────────
// before = victim/app.py (lỗ hổng), after = defense/app.py (đã vá).
export const DIFF_BLOCKS = [
    {
        title: 'Không render chuỗi người dùng như template',
        before: [
            { t: '# victim/app.py', cls: 'cmt' },
            { t: 'result = render_template_string(content)', cls: 'bad' }
        ],
        after: [
            { t: '# defense/app.py', cls: 'cmt' },
            { t: "return render_template('render.html', content=content)", cls: 'hl' }
        ],
        note: 'content trở thành DATA truyền vào template tĩnh, không còn là mã Jinja2 được thực thi → triệt tiêu SSTI.'
    },
    {
        title: 'Không echo exception ra response',
        before: [
            { t: 'except Exception as e:' },
            { t: "    return f'<pre>Error: {str(e)}</pre>', 500", cls: 'bad' }
        ],
        after: [
            { t: 'except Exception as e:' },
            { t: '    logger.error(...)  # log nội bộ', cls: 'cmt' },
            { t: "    return '<pre>500 Internal Server Error</pre>', 500", cls: 'hl' }
        ],
        note: 'Đóng "kênh lỗi": client chỉ thấy 500 chung chung; chi tiết nằm trong log nội bộ → oracle ValueError không còn rò rỉ dữ liệu.'
    },
    {
        title: 'Whitelist thay Blacklist + tắt debug',
        before: [
            { t: "blacklist = ['_', 'os', 'system', ...]", cls: 'bad' },
            { t: 'app.run(..., debug=True)', cls: 'bad' }
        ],
        after: [
            { t: '# không nhận template từ user (escape as data)', cls: 'cmt' },
            { t: "return render_template('safe_render.html', content=content)", cls: 'hl' },
            { t: 'app.run(..., debug=False)', cls: 'hl' }
        ],
        note: 'Blacklist luôn bị bypass (hex, attr, parameter pollution). Chỉ escape/whitelist mới an toàn; debug=False chặn traceback.'
    }
];

export const REMEDIATIONS = [
    { title: 'Dùng render_template', body: 'Luôn truyền dữ liệu vào template tĩnh; không bao giờ render_template_string() trên input người dùng.' },
    { title: 'Generic errors', body: 'Không dùng str(e) trong phản hồi HTTP. Chỉ log lỗi chi tiết vào kênh nội bộ; client nhận 500 trung tính.' },
    { title: 'SandboxedEnvironment', body: 'Nếu buộc phải render động, dùng jinja2.sandbox.SandboxedEnvironment để chặn os/globals và các thuộc tính nguy hiểm.' }
];
