// app.js — MangaVerse SPA router. Parse location.hash → mount view vào #view.
// Routes: #/ (home) · #/comic/<id> · #/search?q=…
// Site là TARGET để khai thác bằng Burp: các tính năng (search, xem trước bình luận)
// tự phát request tới endpoint lỗ hổng → sinh viên thấy sink trong Burp HTTP history.

import { renderHome } from './home-view.js';
import { renderComicDetail } from './comic-detail-view.js';
import { renderSearch } from './search-view.js';

const view = document.getElementById('view');

// Parse hash → { path: string[], query: URLSearchParams }.
function parseRoute() {
    let h = location.hash.replace(/^#/, '');
    if (!h || h === '/') return { path: [''], query: new URLSearchParams() };
    const qIdx = h.indexOf('?');
    const query = new URLSearchParams(qIdx >= 0 ? h.slice(qIdx + 1) : '');
    const pathStr = (qIdx >= 0 ? h.slice(0, qIdx) : h).replace(/^\//, '').replace(/\/$/, '');
    return { path: pathStr.split('/'), query };
}

function route() {
    const { path, query } = parseRoute();
    const head = path[0];

    if (head === 'comic' && path[1]) renderComicDetail(view, path[1]);
    else if (head === 'search') renderSearch(view, query.get('q') || '');
    else renderHome(view);

    view.focus();
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
}

function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Search form → điều hướng tới trang kết quả (#/search?q=).
function wireSearch() {
    const form = document.getElementById('search-form');
    const input = document.getElementById('search-input');
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        const q = input.value.trim();
        location.hash = q ? `#/search?q=${encodeURIComponent(q)}` : '#/';
    });
}

wireSearch();
window.addEventListener('hashchange', route);
route();
