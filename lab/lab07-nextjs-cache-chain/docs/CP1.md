# CP1 — SSR baseline

```bash
curl -i http://127.0.0.1:3007/dos
```

Kỳ vọng `Content-Type: text/html` và `Cache-Control` private/no-store. Gửi hai
lần; `render-id` phải khác nhau.
