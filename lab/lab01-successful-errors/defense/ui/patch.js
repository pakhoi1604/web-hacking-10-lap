// patch.js — Stage Vá: diff victim↔defense, tóm tắt remediation, và differential
// runner (chạy lại payload lên victim để chứng minh vẫn RÒ RỈ, đối chiếu bản vá
// tại localhost:5001). Cùng UI có thể mở ở :5001 bằng ./script.sh up-secure.

import { el, clear, codeBlock, highlightMarker } from './dom.js';
import { request } from './api-client.js';
import { PAYLOADS } from './payloads.js';
import * as content from './content.js';
import * as state from './state.js';

const DEFENSE_URL = 'http://localhost:5001';
let replaySelect, replayResultEl;

export function renderPatch(root) {
    clear(root);
    state.markVisited('patch');   // đã xem mục Vá (stage hoàn tất khi kèm patchReplayed)
    root.appendChild(el('div.section-head', {}, [
        el('span.eyebrow', { text: 'Hướng dẫn' }),
        el('h2', { text: 'Giai đoạn 4 — Vá' }),
        el('p', { text: 'So mã lỗ hổng với bản vá, rồi chạy lại cùng payload để chứng minh victim vẫn rò rỉ còn bản vá thì không.' })
    ]));

    // Diff blocks
    const diffCard = el('div.card');
    diffCard.appendChild(el('h3', { text: 'Khác biệt cốt lõi: victim → defense' }));
    for (const b of content.DIFF_BLOCKS) diffCard.appendChild(diffBlock(b));
    root.appendChild(diffCard);

    // Remediation
    const remCard = el('div.card');
    remCard.appendChild(el('h3', { text: 'Ba nguyên tắc vá triệt để' }));
    const grid = el('div.remediation');
    content.REMEDIATIONS.forEach((r, i) => grid.appendChild(el('div.remedy', {}, [
        el('div.r-num', { text: String(i + 1) }),
        el('b', { text: r.title }),
        el('p', { text: r.body })
    ])));
    remCard.appendChild(grid);
    root.appendChild(remCard);

    // Differential runner
    const diffRunCard = el('div.card');
    diffRunCard.appendChild(el('h3', { text: 'Đối chiếu trực tiếp (differential)' }));
    diffRunCard.appendChild(el('p', { text: 'Chọn payload đã dùng ở giai đoạn Khai thác và chạy lại trên victim (:5000). Kết quả: victim vẫn rò rỉ.' }));

    replaySelect = el('select', { 'aria-label': 'Chọn payload chạy lại' },
        PAYLOADS.map((p) => el('option', { value: p.key }, [p.label])));

    diffRunCard.appendChild(el('div.editor-actions', {}, [
        replaySelect,
        el('button.btn.btn-primary', { type: 'button', onClick: replay }, ['▶ Chạy lại trên victim'])
    ]));

    replayResultEl = el('div.verdict-pair', {}, [
        verdictBox('leak', 'Victim :5000', 'Chưa chạy — bấm "Chạy lại".'),
        verdictBox('safe', 'Defense :5001 (bản vá)', 'Mở bằng ./script.sh up-secure rồi chạy CÙNG payload — trả 500 trống, không rò rỉ.')
    ]);
    diffRunCard.appendChild(replayResultEl);

    diffRunCard.appendChild(el('div.callout.callout-info', {}, [
        el('span.ic', { text: '🔗' }),
        el('p', {}, [
            document.createTextNode('Mở bản vá cùng giao diện để tự đối chiếu an toàn (cross-origin): '),
            el('a', { href: DEFENSE_URL + '/', target: '_blank', rel: 'noopener' }, [DEFENSE_URL]),
            document.createTextNode(' — trang chủ defense cho thấy cùng payload không còn rò rỉ.')
        ])
    ]));
    root.appendChild(diffRunCard);
}

function diffBlock(b) {
    return el('div.diff-block', {}, [
        el('div.diff-title', { text: b.title }),
        el('div.diff-cols', {}, [
            el('div.diff-side.diff-before', {}, [el('span.side-label', { text: '✗ Trước (victim)' }), codeBlock(b.before)]),
            el('div.diff-side.diff-after', {}, [el('span.side-label', { text: '✓ Sau (defense)' }), codeBlock(b.after)])
        ]),
        el('div.diff-note', { text: b.note })
    ]);
}

function verdictBox(kind, title, msg) {
    return el(`div.verdict-box.${kind}`, {}, [
        el('div.vb-head', {}, [
            document.createTextNode(title),
            el('span.pill.' + (kind === 'leak' ? 'pill-red' : 'pill-green'), { text: kind === 'leak' ? 'RÒ RỈ' : 'AN TOÀN' })
        ]),
        el('pre', { text: msg })
    ]);
}

async function replay() {
    const preset = PAYLOADS.find((p) => p.key === replaySelect.value) || PAYLOADS[0];
    const path = preset.buildPath(preset.template);

    const leakBox = replayResultEl.firstChild;
    const pre = leakBox.querySelector('pre');
    pre.textContent = `Đang gọi ${path} …`;

    const res = await request(path);
    if (res.networkError) { pre.textContent = res.error; return; }

    clear(pre);
    const { frag, matched } = highlightMarker(res.body, preset.marker);
    pre.appendChild(document.createTextNode(`HTTP ${res.status}\n`));
    pre.appendChild(frag);

    if (matched && res.status >= 500) {
        state.markPatchReplayed();   // hoàn tất stage Vá → progress tiến tới 100%
    }
}
