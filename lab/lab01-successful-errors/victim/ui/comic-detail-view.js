// comic-detail-view.js — Trang chi tiết truyện: bìa/mô tả/chương + khu bình luận.
// SINK (ẩn): ô "Xem trước bình luận" gửi tới /safe-render (backend có blacklist) dạng
// fire-and-forget → xuất hiện trong Burp HTTP history. FE chỉ hiện preview trung tính;
// việc bypass filter + đọc flag (thêm &key=FLAG_TASK4) làm trong Burp/Repeater.

import { el, clear } from './dom.js';
import { COMIC_BY_ID } from './catalog.js';
import { coverEl } from './site-ui.js';
import { fireSink } from './api-client.js';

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
    const previewArea = el('div.preview-box', { id: 'preview-area' });

    const form = el('div.comment-form', {}, [
        textarea,
        el('div.row', {}, [
            el('button.btn.btn-primary', { type: 'button', onClick: () => preview(textarea.value, previewArea) }, ['Xem trước']),
            el('button.btn.btn-ghost.btn-sm', { type: 'button', disabled: 'true' }, ['Gửi (yêu cầu đăng nhập)'])
        ]),
        previewArea
    ]);
    panel.appendChild(form);
    return panel;
}

function preview(content, area) {
    clear(area);
    if (!content.trim()) {
        area.appendChild(el('div.notice.info', {}, [el('span.ic', { text: 'ℹ️' }), el('span', { text: 'Nhập nội dung để xem trước.' })]));
        return;
    }
    // SINK: gửi bình luận qua backend preview (sink có blacklist). Chỉ để lộ endpoint trong Burp.
    fireSink(`/safe-render?content=${encodeURIComponent(content)}`);
    // Preview trung tính (blind): hiện lại nội dung dạng text — không đọc response server.
    area.appendChild(el('div.notice.info', {}, [
        el('span.ic', { text: '👁️' }),
        el('div', {}, [el('b', { text: 'Xem trước:' }), el('p', { style: 'margin:4px 0 0', text: content })])
    ]));
}
