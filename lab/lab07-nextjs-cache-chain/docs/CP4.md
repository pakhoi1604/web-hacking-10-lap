# CP4 — Stored XSS qua cache replay

## Mục tiêu

`/xss` là route đào tạo duy nhất phản chiếu `User-Agent` vào unsafe HTML sink.
Mục tiêu là kiểm tra hai điều kiện bắt buộc của Stored XSS trong chain này:

1. crafted data request chứa payload được replay về normal `/xss`;
2. normal response phát payload đó với `Content-Type: text/html`.

Nếu thiếu một trong hai, không kết luận Stored XSS đã tái hiện.

## Thao tác cục bộ

Reset cache state trước mỗi lần đo, rồi chạy runner local-only:

```bash
./script.sh reset
./script.sh run-xss
```

Runner dùng payload không exfiltrate, chỉ đặt thuộc tính DOM local:

```html
<img src=x onerror="document.documentElement.dataset.lab07Xss='executed'">
```

Evidence nằm ở `evidence/xss-<next-version>/`.

## Quy tắc verdict

- `nativeReplay: true`: `pageProps.announcementHtml` đã giải mã trong normal
  response trùng payload của poison, đồng thời body poison và clean có cùng
  digest; đây mới là điều kiện cache replay.
- `storedXss: true`: ngoài replay, normal response có `Content-Type: text/html`.
- `storedXss: false`: normal response là JSON/non-executable hoặc không replay;
  ghi kết quả âm, không đổi header/application code để ép execution.

Chỉ mở `http://127.0.0.1:3007/xss` trong browser local sau khi runner báo
`storedXss: true`. Không thay payload bằng code exfiltration, cookie access hay
network request ngoài lab.
