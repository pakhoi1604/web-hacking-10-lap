// leak-detector.js — Nhận diện rò rỉ qua KÊNH LỖI (500) và render "trang lỗi
// server" realistic. Dùng chung bởi search-view (/render) và comic-detail-view
// (/safe-render). Chống XSS: chèn body server bằng textContent + highlight <mark>.
//
// Ngữ nghĩa đồng bộ gate M3: chỉ status>=500 mang marker mới tính là rò rỉ
// (200 chứa flag KHÔNG tính — kênh lỗi mới là oracle).

import { el, highlightMarker } from './dom.js';
import { MARKERS } from './payloads.js';
import * as state from './state.js';

// Ưu tiên marker cụ thể trước (rce/ssti/bypass) rồi engine.
const MARKER_TASKS = [
    { key: 'rce',    task: 'task3', marker: MARKERS.rce },
    { key: 'ssti',   task: 'task2', marker: MARKERS.ssti },
    { key: 'bypass', task: 'task4', marker: MARKERS.bypass },
    { key: 'engine', task: 'task1', marker: MARKERS.engine }
];

function matches(marker, body) {
    return marker instanceof RegExp ? marker.test(body) : (typeof marker === 'string' && body.includes(marker));
}

// Bỏ wrapper <pre> để đọc như thông điệp lỗi (string op — an toàn, không parse HTML).
function cleanBody(body) {
    return body.replace(/<\/?pre>/gi, '').trim();
}

// Render trang lỗi 500 realistic vào container; highlight marker khớp (nếu có);
// cập nhật state cho task tương ứng. Trả { leaked: bool, hits: [...] }.
export function renderServerError(container, res, path) {
    const body = cleanBody(res.body);
    const hits = MARKER_TASKS.filter((m) => matches(m.marker, res.body));
    const primary = hits[0];   // marker ưu tiên cao nhất để highlight

    const page = el('div.error-page', {}, [
        el('div.error-head', {}, [
            el('span.code', { text: `${res.status} Internal Server Error` }),
            el('span.path', { text: `GET ${decodeURIComponent(path)}` })
        ])
    ]);

    const trace = el('pre.error-trace');
    if (primary) {
        const { frag } = highlightMarker(body, primary.marker);
        trace.appendChild(frag);
    } else {
        trace.appendChild(document.createTextNode(body || '(không có nội dung)'));
    }
    page.appendChild(trace);
    page.appendChild(el('div.error-foot', {
        text: 'Werkzeug · Flask đang bật chế độ debug — traceback hiển thị công khai.'
    }));

    container.appendChild(page);

    // Cập nhật tiến độ: engine → task1 'solved'; còn lại → 'leaked'.
    for (const h of hits) state.setTaskState(h.task, h.task === 'task1' ? 'solved' : 'leaked');

    return { leaked: hits.length > 0, hits };
}
