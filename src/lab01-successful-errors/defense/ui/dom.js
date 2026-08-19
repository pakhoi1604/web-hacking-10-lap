// dom.js — Helper DOM tối giản, AN TOÀN (dùng textContent, không innerHTML với
// dữ liệu server/người dùng) — dùng chung cho các view của site.

// el('div.card', {onClick}, [children | string]) → HTMLElement.
// selector: 'tag', 'tag.class.class', '.class' (mặc định div).
export function el(selector, props = {}, children = []) {
    const [tagRaw, ...classes] = selector.split('.');
    const tag = tagRaw || 'div';
    const node = document.createElement(tag);
    if (classes.length) node.className = classes.join(' ');
    for (const [k, v] of Object.entries(props)) {
        if (v == null) continue;
        if (k === 'text') node.textContent = v;
        else if (k === 'html') node.innerHTML = v;               // CHỈ dùng cho markup tĩnh tin cậy
        else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
        else if (k === 'dataset') Object.assign(node.dataset, v);
        else node.setAttribute(k, v);
    }
    const list = Array.isArray(children) ? children : [children];
    for (const c of list) {
        if (c == null) continue;
        node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    }
    return node;
}

export function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }
