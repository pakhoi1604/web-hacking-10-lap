// api-client.js — Helper tối giản: các tính năng site (search, xem trước bình luận)
// PHÁT request tới endpoint lỗ hổng để chúng xuất hiện trong Burp HTTP history.
// Fire-and-forget: FE không đọc/hiển thị response (khai thác đọc raw trong Burp/Repeater).

// fireSink(path): gửi GET same-origin tới path (đã encode); nuốt mọi lỗi để site
// im lặng như thật khi container tắt (không lộ hạ tầng).
export function fireSink(path) {
    try { fetch(path).catch(() => {}); } catch { /* bỏ qua */ }
}
