# Lab 07 — Next.js Native Cache Replay

## Sử dụng có trách nhiệm

- Chỉ thực hành trên fixture cục bộ được cung cấp tại `127.0.0.1:3007`.
- Không gửi các header hoặc tham số nội bộ của Next.js tới website bên ngoài hay hệ thống không có uỷ quyền.
- Mọi marker và payload trong lab chỉ phục vụ mục đích đào tạo, không thu thập hoặc gửi dữ liệu ra ngoài môi trường lab.

## Bối cảnh

Victim là một ứng dụng Next.js Pages Router sử dụng Server-Side Rendering và chạy trực tiếp bằng `next start`. Lab không sử dụng Nginx, CDN, reverse proxy cache, Redis, service worker hoặc application cache tự viết.

Sinh viên cần kiểm tra khả năng ép một response động trở thành cacheable, sau đó xác định response đã bị đầu độc có được phát lại cho request bình thường hay không.

Chỉ được kết luận khai thác thành công khi có bằng chứng từ request sạch của nạn nhân. Việc quan sát thấy `s-maxage`, `x-nextjs-cache`, JSON response hoặc trạng thái `200` ở request tấn công chưa đủ để chứng minh tác động.

## Khởi động lab

```bash
cd lab/lab07-nextjs-cache-chain
./script.sh check
./script.sh up 14.2.6
docker compose ps
```

Chờ service `victim` chuyển sang trạng thái `healthy`.

Có thể kiểm tra ứng dụng tại:

```text
http://127.0.0.1:3007/
```

Để xoá trạng thái cache và khởi tạo lại victim:

```bash
./script.sh reset
```

Mỗi câu phải được thực hiện sau một lần reset độc lập, trừ khi tài liệu checkpoint quy định khác.

---

# Câu 1 — Denial of Service qua Cache Poisoning

## Yêu cầu

Tìm cách làm một route SSR vốn trả trang HTML bình thường bị đầu độc bằng một representation không phù hợp, sau đó chứng minh một request sạch tới cùng route nhận lại representation đã bị cache.

Request của nạn nhân dùng để kiểm chứng không được chứa header hoặc tham số tấn công.

## Điều kiện hoàn thành

Câu 1 chỉ được xem là hoàn thành khi có đủ các bằng chứng sau:

1. **Baseline hợp lệ**
   - Request bình thường tới route mục tiêu trả HTML.
   - Response có chính sách không shared-cache.
   - Hai request baseline độc lập tạo hai `renderId` khác nhau.

2. **Poison response được tạo**
   - Crafted request làm response chuyển sang representation gây gián đoạn, ví dụ JSON `pageProps` thay cho HTML.
   - Response chứa một marker do sinh viên lựa chọn.
   - Response đi qua cache path của Next.js và tạo một cache entry mới.

3. **Request sạch bị replay**
   - Request kiểm chứng không chứa header hoặc query parameter tấn công.
   - Response sạch chứa cùng marker và cùng `renderId` với poison response, hoặc có body digest giống poison response.
   - Người dùng nhận representation không phù hợp với route HTML bình thường.

4. **Tác động DoS được chứng minh**
   - Route không còn cung cấp đúng nội dung HTML cho request sạch.
   - Kết luận phải chỉ rõ đây là DoS ở mức route hoặc ứng dụng, không nhất thiết là toàn bộ server ngừng hoạt động.

## Evidence phải nộp

- Raw response của ít nhất hai baseline request.
- Raw poison request và response.
- Raw clean victim request và response.
- Bảng so sánh tối thiểu gồm:
  - `Content-Type`;
  - `Cache-Control`;
  - `x-nextjs-cache` nếu có;
  - marker;
  - `renderId`;
  - body digest hoặc đoạn body chứng minh replay.
- Kết luận ngắn giải thích vì sao evidence chứng minh hoặc không chứng minh DoS.

---

# Câu 2 — Stored XSS qua Cache Poisoning

## Yêu cầu

Tìm cách đưa một payload HTML vô hại vào response của victim, làm response đó được cache và chứng minh payload được phát lại rồi thực thi khi một trình duyệt nạn nhân truy cập route bằng request sạch.

Payload chỉ được phép tạo một dấu hiệu cục bộ trong DOM, ví dụ đặt một thuộc tính `data-*` hoặc một biến JavaScript dùng riêng cho lab. Không được đọc cookie, local storage, token hoặc gửi dữ liệu tới dịch vụ khác.

## Điều kiện hoàn thành

Câu 2 chỉ được xem là hoàn thành khi có đủ các bằng chứng sau:

1. **Có nguồn dữ liệu do attacker kiểm soát**
   - Sinh viên xác định được một header, query parameter hoặc input khác ảnh hưởng tới nội dung response.
   - Input đó xuất hiện trong representation của route mục tiêu.

2. **Có HTML sink không an toàn**
   - Input được đưa vào HTML theo cách cho phép browser diễn giải như markup hoặc script-capable content.
   - Sinh viên phải phân biệt rõ lỗi output encoding với lỗi cache poisoning.

3. **Poison response được lưu**
   - Crafted HTML request chứa payload HTML cố định và marker riêng.
   - Poison response đi qua cache path và tạo cache entry mới.
   - Evidence ghi lại marker, `renderId`, `Content-Type` và trạng thái cache.

4. **Request sạch nhận lại payload**
   - Browser nạn nhân truy cập route mà không chứa header hoặc tham số tấn công.
   - Response của browser chứa cùng marker và cùng `renderId` với poison response, hoặc có bằng chứng tương đương về replay.

5. **Payload thực thi trong origin của victim**
   - Browser tạo đúng dấu hiệu DOM cục bộ được định nghĩa trong đề bài.
   - Việc payload chỉ xuất hiện dưới dạng text hoặc nằm trong JSON nhưng không được browser thực thi không được tính là hoàn thành.

## Evidence phải nộp

- Raw baseline response của route XSS.
- Raw poison request và response.
- Raw clean browser request hoặc network trace tương ứng.
- Marker và `renderId` chứng minh replay.
- Evidence browser-local chứng minh payload đã thực thi, ví dụ:

```text
document.documentElement.dataset.lab07Xss === "executed"
```

- Giải thích ngắn hai thành phần độc lập của chuỗi:
  - cache poisoning làm response của attacker được phát lại;
  - unsafe HTML sink làm dữ liệu trở thành mã có thể thực thi.

---

# Kiểm tra đối chứng trên phiên bản đã vá

Sau khi hoàn thành hai câu với phiên bản dễ tổn thương, chạy lại cùng phép thử trên Next.js `14.2.10`:

```bash
./script.sh down
./script.sh up 14.2.10
```

Mỗi câu chỉ đạt phần kiểm chứng phòng thủ khi:

- crafted request không còn làm request sạch nhận poison representation;
- route hợp lệ vẫn hoạt động bình thường;
- payload XSS không được phát lại hoặc không được thực thi;
- kết luận dựa trên clean request của cùng lần chạy, không suy luận chỉ từ việc phiên bản đã thay đổi.

# Ràng buộc đánh giá

- Không thêm Nginx, CDN, reverse proxy cache hoặc cache tự viết để làm bài pass.
- Không sửa source Next.js để ép request sạch đọc cache entry.
- Không xem `s-maxage`, `x-nextjs-cache`, JSON ở poison response hoặc status `200` là bằng chứng đầy đủ.
- Không dùng ảnh chụp giao diện thay cho raw HTTP evidence.
- Nếu request sạch tạo HTML mới với marker sạch và `renderId` mới, phải ghi kết quả âm: **không có native replay trong lần đo đó**.
- Mọi dữ liệu, payload và tác động phải nằm trong môi trường lab cục bộ.

# Runner tự động cho Câu 2

Sau khi victim `14.2.6` healthy, có thể chạy proof browser bằng Playwright
Docker pin:

```bash
./script.sh reset
./script.sh run-xss-browser
```

Runner poison route `/xss` bằng HTML representation, mở browser tới URL sạch
`/xss`, rồi assert:

```js
document.documentElement.dataset.lab07Xss === "executed"
```

Evidence được ghi vào `evidence/xss-browser/`, gồm `summary.json` và screenshot
attempt. Nếu runner không thấy DOM flag, kết quả phải được xem là negative
result cho phần browser execution, không được suy luận XSS chỉ từ HTTP replay.
