// guide-view.js — Route #/guide: "trang hướng dẫn" (link kín đáo ở footer).
// 4 mục: Định vị / Hiểu / Khai thác / Vá. Tái dùng content.js (dữ liệu),
// exploit.js (console preset/checklist/nộp flag), patch.js (diff + differential).
// Tiến độ dùng chung state.js với các surface site (search/comment).

import { el, clear, codeBlock } from './dom.js';
import * as content from './content.js';
import * as state from './state.js';
import { renderExploit } from './exploit.js';
import { renderPatch } from './patch.js';

const SECTIONS = [
    { id: 'locate', label: 'Định vị' },
    { id: 'understand', label: 'Hiểu' },
    { id: 'exploit', label: 'Khai thác' },
    { id: 'patch', label: 'Vá' }
];

let unsubProgress = null;   // huỷ subscription cũ khi guide được mount lại

export function renderGuide(root, section) {
    clear(root);
    const page = el('div.page.wrap');

    page.appendChild(el('div.guide-head', {}, [
        el('h1', { text: 'Hướng dẫn khai thác — Lab 01: Successful Errors (Blind SSTI)' }),
        el('p', { text: 'Site MangaVerse đang cấu hình sai: ô tìm kiếm và ô xem trước bình luận render chuỗi người dùng qua template engine. Bốn bước dưới đây dẫn bạn từ định vị đến vá.' })
    ]));

    // Điều hướng phụ
    page.appendChild(el('nav.guide-nav', { 'aria-label': 'Mục hướng dẫn' },
        SECTIONS.map((s) => el('a', { href: `#/guide/${s.id}`, dataset: { sec: s.id } }, [s.label]))));

    // Progress mini
    page.appendChild(progressMini());

    // Bốn mục
    page.appendChild(sectionLocate());
    page.appendChild(sectionUnderstand());

    // Wrapper trần (không .card): renderExploit/renderPatch tự tạo .card bên trong.
    const exploitWrap = el('section', { id: 'guide-exploit', style: 'margin-top:20px' });
    page.appendChild(exploitWrap);
    const patchWrap = el('section', { id: 'guide-patch', style: 'margin-top:20px' });
    page.appendChild(patchWrap);

    root.appendChild(page);

    // Mount console + patch (tự render nội dung riêng).
    renderExploit(exploitWrap);
    renderPatch(patchWrap);

    // Đã xem 2 mục tĩnh → đánh dấu để tiến độ phản ánh (khớp computeStageDone).
    state.markVisited('locate');
    state.markVisited('understand');

    highlightNav(section);
    if (section) scrollToSection(section);
}

// ── Progress mini (dùng chung state) ─────────────────────────────────────────
function progressMini() {
    const fill = el('div.fill');
    const pct = el('span.pct', { text: '0%' });
    const score = el('span.score', {}, ['Điểm: ', el('b', { id: 'g-score', text: '0' }), ' / 100đ']);
    const box = el('div.progress-mini', {}, [
        el('div.track', {}, [fill]), pct, score
    ]);
    if (unsubProgress) unsubProgress();     // gỡ listener của lần mount trước
    unsubProgress = state.subscribe((snap) => {
        fill.style.width = `${snap.progress}%`;
        pct.textContent = `${snap.progress}%`;
        const s = box.querySelector('#g-score'); if (s) s.textContent = String(snap.score);
    });
    return box;
}

// ── Mục 1: Định vị ────────────────────────────────────────────────────────────
function sectionLocate() {
    const root = el('section.card', { id: 'guide-locate' });
    root.appendChild(head('Bước 1 — Định vị', 'Xác định bề mặt tấn công (ô search → /render, ô bình luận → /safe-render) và vân tay engine.'));

    const epGrid = el('div.grid-2');
    for (const ep of content.ENDPOINTS) {
        epGrid.appendChild(el('div.card', {}, [
            el('span.pill.' + ep.tagClass, { text: ep.tag }),
            el('h3', { text: `${ep.method} ${ep.path}` }),
            el('p', { text: ep.desc })
        ]));
    }
    root.appendChild(epGrid);

    const table = el('table.data', {}, [
        el('thead', {}, [el('tr', {}, [el('th', { text: 'Payload' }), el('th', { text: 'HTTP' }), el('th', { text: 'Vì sao' })])]),
        el('tbody', {}, content.FINGERPRINT_ROWS.map((r) => el('tr', {}, [
            el('td', {}, [el('code', { text: r.payload })]),
            el('td', {}, [el('span.pill.' + r.statusClass, { text: r.status })]),
            el('td', { text: r.why })
        ])))
    ]);
    root.appendChild(el('div', { style: 'margin-top:16px' }, [
        el('h3', { text: 'Vân tay engine bằng "Successful Errors"' }),
        el('div.table-wrap', {}, [table])
    ]));

    root.appendChild(el('div', { style: 'margin-top:16px' }, [
        el('h3', { text: 'Mã nguồn lỗ hổng (victim /render)' }),
        codeBlock(content.LOCATE_CODE),
        el('div.callout.callout-danger', { style: 'margin-top:12px' }, [
            el('span.ic', { text: '🩸' }),
            el('p', { html: 'Hai dòng đỏ là gốc rễ: <code>render_template_string(content)</code> thực thi chuỗi người dùng, và <code>str(e)</code> ném chi tiết lỗi ra response — chính là trang lỗi bạn thấy khi fuzz ô search.' })
        ])
    ]));
    return root;
}

// ── Mục 2: Hiểu ───────────────────────────────────────────────────────────────
function sectionUnderstand() {
    const root = el('section.card', { id: 'guide-understand' });
    root.appendChild(head('Bước 2 — Hiểu', 'Vì sao kênh lỗi trở thành kênh trích xuất, và oracle [].index(data) hoạt động thế nào.'));

    const flow = el('div.flow');
    content.ORACLE_FLOW.forEach((node, i) => {
        flow.appendChild(el('div.flow-node' + (node.leak ? '.is-leak' : ''), {}, [
            el('b', { text: node.title }), el('code', { text: node.code })
        ]));
        if (i < content.ORACLE_FLOW.length - 1) flow.appendChild(el('span.flow-arrow', { text: '→', 'aria-hidden': 'true' }));
    });
    root.appendChild(el('div', {}, [el('h3', { text: 'Luồng dữ liệu của một "successful error"' }), flow]));

    const grid = el('div.remediation', { style: 'margin-top:16px' });
    for (const s of content.UNDERSTAND_STEPS) {
        grid.appendChild(el('div.remedy', {}, [
            el('div.r-num', { text: String(s.n) }), el('b', { text: s.title }), el('p', { text: s.body })
        ]));
    }
    root.appendChild(grid);
    return root;
}

function head(title, desc) {
    return el('div.section-head', {}, [
        el('span.eyebrow', { text: 'Hướng dẫn' }), el('h2', { text: title }), el('p', { text: desc })
    ]);
}

function highlightNav(section) {
    document.querySelectorAll('.guide-nav a').forEach((a) =>
        a.setAttribute('aria-current', String(a.dataset.sec === section)));
}

function scrollToSection(section) {
    const target = document.getElementById(`guide-${section}`);
    if (target) target.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
}

function reduced() { return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
