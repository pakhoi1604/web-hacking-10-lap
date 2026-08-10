// search-view.js — Trang kết quả tìm kiếm (bề mặt site thật).
// Hiển thị: lọc catalog client-side → lưới truyện khớp.
// SINK (ẩn): cùng query được gửi tới /render (backend render_template_string) dạng
// fire-and-forget → xuất hiện trong Burp HTTP history. FE KHÔNG đọc/hiện response;
// việc khai thác (đọc raw 500, soi flag) làm trong Burp/Repeater.

import { el, clear } from './dom.js';
import { searchComics } from './catalog.js';
import { comicGrid } from './site-ui.js';
import { fireSink } from './api-client.js';

export function renderSearch(root, query) {
    clear(root);
    const page = el('div.page.wrap');

    page.appendChild(el('div.breadcrumb', {}, [
        el('a', { href: '#/' }, ['Trang chủ']), document.createTextNode(' / Tìm kiếm')
    ]));
    // Tiêu đề dùng textContent → không echo query dạng HTML.
    page.appendChild(el('h1', { text: `Kết quả cho: “${query}”` }));

    const results = searchComics(query);
    if (results.length) {
        page.appendChild(el('p.result-count', { text: `Tìm thấy ${results.length} truyện.` }));
        page.appendChild(comicGrid(results));
    } else {
        page.appendChild(el('div.empty', {}, [
            el('div.big', { text: '🔍', 'aria-hidden': 'true' }),
            el('p', { text: 'Không tìm thấy truyện phù hợp trong kho. Thử từ khóa khác?' })
        ]));
    }

    root.appendChild(page);

    // SINK: đẩy query qua backend render (sink SSTI). Chỉ để lộ endpoint trong Burp.
    if (query) fireSink(`/render?content=${encodeURIComponent(query)}`);
}
