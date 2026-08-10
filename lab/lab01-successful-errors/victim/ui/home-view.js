// home-view.js — Trang chủ MangaVerse: banner + lưới truyện. Tĩnh (catalog.js).

import { el, clear } from './dom.js';
import { SITE, COMICS } from './catalog.js';
import { comicGrid } from './site-ui.js';

export function renderHome(root) {
    clear(root);
    const page = el('div.page.wrap');

    // Banner
    const featured = COMICS[0];
    page.appendChild(el('section.hero-banner', {}, [
        el('h1', { text: SITE.tagline }),
        el('p', { text: `Hàng nghìn bộ truyện tranh, manhwa, manhua — cập nhật chương mới mỗi ngày. Đọc ngay “${featured.title}”.` }),
        el('a.btn.btn-ghost', { href: `#/comic/${featured.id}` }, ['Đọc truyện nổi bật →'])
    ]));

    // Đề xuất
    page.appendChild(el('div.section-title', {}, [el('h2', { text: 'Truyện nổi bật' })]));
    page.appendChild(comicGrid(COMICS.slice(0, 5)));

    // Mới cập nhật
    page.appendChild(el('div.section-title', {}, [el('h2', { text: 'Mới cập nhật' })]));
    page.appendChild(comicGrid(COMICS.slice(3)));

    root.appendChild(page);
}
