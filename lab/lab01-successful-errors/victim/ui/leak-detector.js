// leak-detector.js — Hiển thị NGUYÊN phản hồi server (như trình duyệt render mặc
// định) cho 2 sink trên site: search-view (/render) và comic-detail-view
// (/safe-render). KHÔNG tạo UI lỗi riêng, KHÔNG highlight flag (đúng "site thật"
// + recon kiểu CTF — người chơi tự soi flag trong response).
//
// Vẫn phát hiện rò rỉ (ẩn) để đồng bộ tiến độ với trang Guide. Ngữ nghĩa gate M3:
// chỉ status>=500 mang marker mới tính là rò rỉ.

import { el } from './dom.js';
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

// Render phản hồi server VERBATIM vào container qua iframe sandbox srcdoc:
// trình duyệt render đúng HTML server trả (trang trắng + <pre>), nhưng cô lập —
// không chạy script (chống XSS phản xạ vào app cha). Cập nhật tiến độ nếu rò rỉ.
// Trả { leaked: bool, hits: [...] }.
export function renderServerError(container, res, path) {
    const frame = el('iframe.raw-response', {
        sandbox: '',                                  // chặn script/form/nav — chỉ render HTML/CSS
        title: `Phản hồi HTTP ${res.status} từ ${decodeURIComponent(path)}`
    });
    frame.srcdoc = res.body;                          // set qua property → tự escape, không parse ở app cha
    container.appendChild(frame);

    // Phát hiện rò rỉ (ẩn) để tiến độ Guide phản ánh — không hiển thị gì thêm.
    const hits = MARKER_TASKS.filter((m) => matches(m.marker, res.body));
    for (const h of hits) state.setTaskState(h.task, h.task === 'task1' ? 'solved' : 'leaked');

    return { leaked: hits.length > 0, hits };
}
