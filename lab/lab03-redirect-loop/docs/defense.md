# Defense - Khác biệt so với `victim`

`defense/` là bản copy của `victim/`.

Khác biệt duy nhất nằm ở:

```text
defense/src/redirect-state.js
```

So với:

```text
victim/src/redirect-state.js
```

---

## 1. Đoạn vulnerable trong `victim`

Trong `victim/src/redirect-state.js`, khi gặp redirect status không có trong `REDIRECT_CODE`, ví dụ `305`, ứng dụng bật `errorState`:

```js
if (!transition && !ctx.errorState) {
  ctx.errorState = {
    hop,
    reason: 'undefined redirect transition',
    statusCode: response.statusCode,
  };
}
```

Hậu quả: `server.js` trả về `diagnosticReport(ctx)`, làm lộ `ctx.chain`.

---

## 2. Đoạn đã vá trong `defense`

Trong `defense/src/redirect-state.js`, đoạn trên được thay bằng:

```js
if (!transition) {
  // Defense: unknown 3xx statuses are followed without diagnostic mode.
  // This keeps legacy redirect behavior but prevents ctx.chain exfiltration.
  // Intentionally no-op: the next URL is resolved and followed below.
}
```

Ý nghĩa:

* Status `305` không còn tạo `ctx.errorState`.
* `diagnosticReport(ctx)` không được kích hoạt.
* Response không còn chứa `chain`, `FLAG{`, `AccessKeyId`, `SecretAccessKey`.

---

## 3. Kiểm tra khác biệt

Chạy:

```bash
diff -qr victim defense
```

Kết quả mong đợi:

```text
Files victim/src/redirect-state.js and defense/src/redirect-state.js differ
```

Nghĩa là `defense/` chỉ khác `victim/` ở file vá.
