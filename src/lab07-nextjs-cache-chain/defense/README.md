# Lab07 Defense Victim

Đây là counterpart đã vá của victim Lab07. Image dùng `next@14.2.10`, giữ các
route `/dos` và `/xss` để làm positive control, nhưng không dùng external cache
và `/xss` render `User-Agent` dưới dạng text an toàn.

## Chạy

Từ thư mục `lab/lab07-nextjs-cache-chain`:

```bash
docker compose -f docker-compose.secure.yml up --build
```

Defense chỉ mở tại `http://127.0.0.1:3008`.

## Kỳ vọng

- `/dos` và `/xss` bình thường vẫn trả HTML SSR hợp lệ.
- Crafted `__nextDataReq=1` cùng `x-now-route-matches` không được replay cho
  normal request.
- Chuỗi Stored XSS không có unsafe HTML sink và payload không được thực thi.

Tắt environment khi hoàn thành:

```bash
docker compose -f docker-compose.secure.yml down
```
