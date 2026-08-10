// comic-detail-view.js — Trang chi tiết truyện: bìa/mô tả/chương + khu bình luận.
// SINK ẨN: ô "Xem trước bình luận" gửi tới /safe-render (blacklist).
//   - từ khóa cấm (_ , os, popen…) → 403 "nội dung nghi ngờ".
//   - payload hex-bypass (+ key) → 500 rò rỉ FLAG_TASK4.
// "Tùy chọn nâng cao → Thẻ đính kèm" ánh xạ tham số key (đúng payload T4).

import { el, clear } from './dom.js';
import { COMIC_BY_ID } from './catalog.js';
import { coverEl } from './site-ui.js';
import { request } from './api-client.js';
import { renderServerError } from './leak-detector.js';

const STATIC_COMMENTS = [
    { user: 'Minh Anh', color: '#7c3aed', when: '2 giờ trước', text: 'Chương này đỉnh quá, cắm mốc hóng chương sau!' },
    { user: 'Tuấn Kiệt', color: '#db2777', when: '5 giờ trước', text: 'Nét vẽ ngày càng đẹp, tác giả có tâm ghê.' },
    { user: 'Bảo Ngọc', color: '#0891b2', when: 'hôm qua', text: 'Ai giải thích giúp mình đoạn cuối với 😅' }
];

export function renderComicDetail(root, id) {
    clear(root);
    const comic = COMIC_BY_ID[id];
    const page = el('div.page.wrap');

    if (!comic) {
        page.appendChild(el('div.empty', {}, [
            el('div.big', { text: '📭', 'aria-hidden': 'true' }),
            el('p', { text: 'Không tìm thấy truyện này.' }),
            el('a.btn.btn-ghost', { href: '#/' }, ['← Về trang chủ'])
        ]));
        root.appendChild(page);
        return;
    }

    page.appendChild(el('div.breadcrumb', {}, [
        el('a', { href: '#/' }, ['Trang chủ']), document.createTextNode(` / ${comic.title}`)
    ]));

    // Hero
    page.appendChild(el('div.detail-hero', {}, [
        coverEl(comic),
        el('div.detail-meta', {}, [
            el('h1', { text: comic.title }),
            el('div.by', { text: `Tác giả: ${comic.author} · ${comic.year}` }),
            el('div.chip-row', {}, comic.genres.map((g) => el('span.chip', { text: g }))),
            el('div.detail-stats', {}, [
                stat(`★ ${comic.rating}`, 'Đánh giá'),
                stat(String(comic.chapters.length), 'Số chương'),
                stat(comic.status, 'Trạng thái')
            ]),
            el('p.synopsis', { text: comic.synopsis }),
            el('div.reader-bar', {}, [
                el('a.btn.btn-primary', { href: `#/comic/${comic.id}` }, ['Đọc từ chương 1']),
                el('a.btn.btn-ghost', { href: `#/comic/${comic.id}` }, ['Theo dõi'])
            ])
        ])
    ]));

    // Chương
    page.appendChild(el('div.panel', {}, [
        el('h2', { text: 'Danh sách chương' }),
        el('div.chapter-list', {}, comic.chapters.slice(0, 24).map((ch) =>
            el('a', { href: `#/comic/${comic.id}` }, [
                el('span', { text: ch.title }), el('small', { text: ch.date })
            ])))
    ]));

    // Bình luận + ô xem trước (SINK)
    page.appendChild(renderComments());

    root.appendChild(page);
}

function stat(big, label) {
    return el('div.st', {}, [el('b', { text: big }), el('small', { text: label })]);
}

function renderComments() {
    const panel = el('div.panel');
    panel.appendChild(el('h2', { text: `Bình luận (${STATIC_COMMENTS.length})` }));

    for (const c of STATIC_COMMENTS) {
        panel.appendChild(el('div.comment', {}, [
            el('div.avatar', { style: `background:${c.color}` }, [c.user[0]]),
            el('div.c-body', {}, [
                el('b', { text: c.user }), el('small', { text: c.when }),
                el('p', { text: c.text })
            ])
        ]));
    }

    // Form viết bình luận + xem trước.
    const textarea = el('textarea', { placeholder: 'Viết bình luận của bạn…', 'aria-label': 'Nội dung bình luận' });
    const keyInput = el('input', { type: 'text', placeholder: 'vd: tag, nhãn…', 'aria-label': 'Thẻ đính kèm' });
    const adv = el('details.adv', {}, [
        el('summary', { text: 'Tùy chọn nâng cao' }),
        el('div', { style: 'margin-top:8px' }, [
            el('label', { style: 'font-size:12.5px;color:var(--muted)' }, ['Thẻ đính kèm (tham số bổ sung):']),
            keyInput
        ])
    ]);
    const previewArea = el('div.preview-box', { id: 'preview-area' });

    const form = el('div.comment-form', {}, [
        textarea,
        adv,
        el('div.row', {}, [
            el('button.btn.btn-primary', { type: 'button', onClick: () => preview(textarea.value, keyInput.value, previewArea) }, ['Xem trước']),
            el('button.btn.btn-ghost.btn-sm', { type: 'button', disabled: 'true' }, ['Gửi (yêu cầu đăng nhập)'])
        ]),
        previewArea
    ]);
    panel.appendChild(form);
    return panel;
}

async function preview(content, key, area) {
    clear(area);
    if (!content.trim()) { area.appendChild(el('div.notice.info', {}, [el('span.ic', { text: 'ℹ️' }), el('span', { text: 'Nhập nội dung để xem trước.' })])); return; }

    // Đúng như payloads.js buildPath bypass: content encode, &key= ngoài phần encode.
    let path = `/safe-render?content=${encodeURIComponent(content)}`;
    if (key.trim()) path += `&key=${encodeURIComponent(key.trim())}`;

    const res = await request(path);
    if (res.networkError) { area.appendChild(el('div.notice.block', {}, [el('span.ic', { text: '🔌' }), el('span', { text: res.error })])); return; }

    if (res.status === 403) {
        area.appendChild(el('div.notice.block', {}, [
            el('span.ic', { text: '🚫' }),
            el('span', { text: 'Bình luận chứa nội dung nghi ngờ và đã bị hệ thống chặn.' })
        ]));
    } else if (res.status >= 500) {
        renderServerError(area, res, path);   // rò rỉ (bypass) + cập nhật tiến độ
    } else {
        // 200 (blind): xem trước nội dung thô (textContent — không render HTML).
        area.appendChild(el('div.notice.info', {}, [
            el('span.ic', { text: '👁️' }),
            el('div', {}, [el('b', { text: 'Xem trước:' }), el('p', { style: 'margin:4px 0 0', text: content })])
        ]));
    }
}
