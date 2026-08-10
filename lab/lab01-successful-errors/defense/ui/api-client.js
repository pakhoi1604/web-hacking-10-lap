// api-client.js — fetch wrapper gọi endpoint victim SAME-ORIGIN.
// FE do chính victim (BE) serve tại localhost:5000 nên đường dẫn tương đối
// (/render, /safe-render, /check/...) đi thẳng tới cùng host — không CORS/proxy.

// request(path) → { ok, status, body, error?, networkError? }
// - path: đường dẫn tương đối ĐÃ encode (vd payloads.js buildPath()).
// - base: mặc định '' (same-origin). Phase 4 differential có thể truyền
//   'http://localhost:5001' để gọi defense (yêu cầu CORS — mặc định KHÔNG dùng).
export async function request(path, { base = '', timeoutMs = 8000 } = {}) {
    const url = base + path;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetch(url, { signal: controller.signal });
        const body = await res.text();
        return { ok: res.ok, status: res.status, body, url };
    } catch (err) {
        const aborted = err && err.name === 'AbortError';
        return {
            ok: false,
            status: 0,
            body: '',
            url,
            networkError: true,
            error: aborted
                ? `Hết thời gian chờ (${timeoutMs}ms). Container còn chạy? Thử ./script.sh up.`
                : `Lỗi mạng: ${err && err.message ? err.message : 'không rõ'}. Kiểm tra container victim.`
        };
    } finally {
        clearTimeout(timer);
    }
}

// submitFlag(task, flag) → gọi /check/<task>?flag=... same-origin.
// Trả { correct, status, body }. victim/app.py trả text "✅ CORRECT" / "❌ WRONG".
export async function submitFlag(task, flag) {
    const path = `/check/${encodeURIComponent(task)}?flag=${encodeURIComponent(flag)}`;
    const res = await request(path);
    const correct = res.ok && /CORRECT/i.test(res.body);
    return { correct, status: res.status, body: res.body, networkError: res.networkError, error: res.error };
}
