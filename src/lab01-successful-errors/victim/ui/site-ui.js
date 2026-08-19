// site-ui.js — Helper render dùng chung cho các trang site (home/search/detail).
// Giữ DRY cho bìa truyện (cover gradient + emoji) và thẻ truyện.

import { el } from './dom.js';

// Bìa truyện: gradient CSS + emoji (không ảnh ngoài). big=true cho trang chi tiết.
export function coverEl(comic, extra = {}) {
    const c = el('div.cover', {
        style: `background: linear-gradient(150deg, ${comic.cover.c1}, ${comic.cover.c2});`,
        'aria-hidden': 'true'
    }, [document.createTextNode(comic.cover.emoji)]);
    if (extra.rating) c.appendChild(el('span.rating', { text: `★ ${comic.rating}` }));
    if (extra.latest && comic.chapters[0]) c.appendChild(el('span.latest', { text: `Ch. ${comic.chapters[0].n}` }));
    return c;
}

// Thẻ truyện cho grid (home/search).
export function comicCard(comic) {
    return el('a.comic-card', { href: `#/comic/${comic.id}` }, [
        coverEl(comic, { rating: true, latest: true }),
        el('div.meta', {}, [
            el('b', { text: comic.title }),
            el('small', { text: `${comic.author} · ${comic.genres[0]}` })
        ])
    ]);
}

export function comicGrid(comics) {
    return el('div.comic-grid', {}, comics.map(comicCard));
}
