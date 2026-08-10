// search-view.js — Trang kết quả tìm kiếm.
// Bề mặt: lọc catalog client-side → hiện truyện thật (như site bình thường).
// SINK ẨN: cùng query được gửi tới /render (backend render_template_string).
//   - 200 → render thành công ngầm, chỉ hiện kết quả catalog (đúng chất blind).
//   - 500 → trang lỗi server rò rỉ (kênh khai thác). Không gợi ý/callout (recon CTF).

import { el, clear } from './dom.js';
import { searchComics } from './catalog.js';
import { comicGrid } from './site-ui.js';
import { request } from './api-client.js';
import { renderServerError } from './leak-detector.js';

export function renderSearch(root, query) {
    clear(root);
    const page = el('div.page.wrap');

    page.appendChild(el('div.breadcrumb', {}, [
        el('a', { href: '#/' }, ['Trang chủ']), document.createTextNode(' / Tìm kiếm')
    ]));
    // Tiêu đề dùng textContent → không echo query dạng HTML.
    page.appendChild(el('h1', { text: `Kết quả cho: “${query}”` }));

    // Vùng lỗi server (điền khi backend trả 500). Đặt trên kết quả để dễ nhận ra khi fuzz.
    const serverArea = el('div', { id: 'server-area' });
    page.appendChild(serverArea);

    // Kết quả catalog (bề mặt "site thật").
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

    // SINK: gửi query tới backend render (blind). Chỉ 500 mới lộ.
    fireBackendSearch(query, serverArea);
}

async function fireBackendSearch(query, serverArea) {
    if (!query) return;
    const path = `/render?content=${encodeURIComponent(query)}`;
    const res = await request(path);
    if (res.networkError) return;                 // im lặng như site thật (không lộ hạ tầng)
    if (res.status >= 500) {
        clear(serverArea);
        renderServerError(serverArea, res, path);  // trang lỗi rò rỉ + cập nhật tiến độ
    }
}
