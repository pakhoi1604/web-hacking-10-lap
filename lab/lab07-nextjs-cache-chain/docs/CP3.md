# CP3 — Native replay gate bằng clean request

## 1. Mục tiêu kỹ thuật

CP3 là checkpoint quyết định. Nó trả lời đúng một câu hỏi: request bình thường
không có query/header crafted có nhận lại representation được tạo ở CP2 không?

Không dùng UI, cache header hay log container làm câu trả lời thay cho raw
response của clean request.

## 2. Thao tác

Ngay sau CP2 B, gửi request mới, sạch hoàn toàn:

```bash
curl -i --fail \
  -H 'User-Agent: CLEAN-VICTIM' \
  http://127.0.0.1:3007/dos
```

Request này **không được có**:

```text
__nextDataReq=1
x-now-route-matches
x-lab-marker: POISON-001
```

So sánh response với raw CP1 và CP2 B bằng bảng sau:

| Thuộc tính | CP1 | CP2 B | CP3 clean |
| --- | --- | --- | --- |
| Representation | HTML | JSON `pageProps` | quan sát thực tế |
| Content-Type | HTML | JSON | quan sát thực tế |
| Cache-Control | no-store | s-maxage | quan sát thực tế |
| Marker | CP1 marker | `POISON-001` | quan sát thực tế |
| Render ID | baseline ID | poison ID | quan sát thực tế |

## 3. Quy tắc verdict

### PASS — native replay/DoS được quan sát

Chỉ ghi PASS nếu CP3 có cả hai điều kiện:

```text
CP3 render-id == CP2 poison render-id
CP3 marker    == POISON-001
```

CP3 có thể trả JSON hoặc HTML mang poison representation; evidence body mới là
điều quyết định. Lưu raw response trước khi kết luận.

### FAIL — không quan sát native replay

Ghi FAIL nếu CP3 trả HTML SSR mới với:

```text
Content-Type: text/html; charset=utf-8
Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate
marker: clean
render-id: khác CP2
```

Đây là kết quả nghiên cứu hợp lệ. Không thêm Nginx, CDN simulator, Redis,
service worker, custom `Map()` cache hoặc patch Next.js để biến FAIL thành PASS.

## 4. Dùng runner để đối chiếu

Sau khi tự làm thủ công, chạy:

```bash
./script.sh run
```

Runner lưu `baseline-response.txt`, `poison-response.txt`,
`victim-response.txt` và `digest-summary.json` trong
`evidence/<next-version>/`. Runner exit `0` khi cả marker và render ID replay;
exit `1` khi không replay.

## 5. Evidence cần nộp

- CP2 B và CP3 raw response trong cùng run.
- Bảng so sánh năm thuộc tính ở phần 2.
- Verdict PASS/FAIL kèm lý do dựa trên marker + render ID.
- Nếu FAIL, một câu xác nhận không thêm external cache để thay đổi kết quả.
