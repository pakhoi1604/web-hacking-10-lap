// dom.js — Helper DOM tối giản, AN TOÀN (dùng textContent, không innerHTML với
// dữ liệu server) — dùng chung cho các renderer stage.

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

// Render một khối code từ mảng dòng {t, cls?}. An toàn: mỗi dòng là textContent.
export function codeBlock(lines) {
    const pre = el('pre.code');
    lines.forEach((line, i) => {
        const span = el('span', { text: line.t });
        if (line.cls) span.className = line.cls;
        pre.appendChild(span);
        if (i < lines.length - 1) pre.appendChild(document.createTextNode('\n'));
    });
    return pre;
}

// Bọc phần khớp marker (regex|string) trong <mark>, phần còn lại textContent.
// Trả về DocumentFragment. KHÔNG dùng innerHTML với body server → chống XSS.
export function highlightMarker(text, marker) {
    const frag = document.createDocumentFragment();
    let regex;
    if (marker instanceof RegExp) {
        regex = new RegExp(marker.source, marker.flags.includes('g') ? marker.flags : marker.flags + 'g');
    } else if (typeof marker === 'string' && marker) {
        // Với flag prefix (vd 'FLAG{SSTI_BASIC'), highlight tới hết dấu '}' nếu có.
        regex = new RegExp(escapeRegex(marker) + '[^}]*}?', 'g');
    } else {
        frag.appendChild(document.createTextNode(text));
        return { frag, matched: false };
    }
    let last = 0, m, matched = false;
    while ((m = regex.exec(text)) !== null) {
        matched = true;
        if (m.index > last) frag.appendChild(document.createTextNode(text.slice(last, m.index)));
        frag.appendChild(el('mark', { text: m[0] }));
        last = m.index + m[0].length;
        if (m.index === regex.lastIndex) regex.lastIndex++;   // tránh vòng lặp vô hạn với match rỗng
    }
    if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
    return { frag, matched };
}

function escapeRegex(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
