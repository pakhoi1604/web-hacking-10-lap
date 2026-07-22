# CP2: Tự xây dựng Redirect-Host Inference Oracle

## 1. Mục tiêu kỹ thuật

CP2 yêu cầu sinh viên tự xây toàn bộ attacker để suy ra thứ tự redirect host
từ browser timing. Attacker không được đọc dữ liệu victim; observation surface
là connection-pool pressure và request ordering.

`attacker/public/poc.html` của lab là reference implementation, không phải
lời giải để chạy cho checkpoint này. Chỉ tham khảo sau khi đã tự làm hoặc khi
instructor cho phép so sánh.

## 2. Quy trình xây dựng

Viết lại `attacker/server.js` và `attacker/public/poc.html` bằng local Docker
origins. Docker-related files là hạ tầng lab cung cấp. Implementation phải:

1. Cho server attacker cung cấp long-lived endpoint; PoC tạo 255 request tới
   `sleep0.attacker.test` đến
   `sleep254.attacker.test` trên path `/360`.
2. Mở popup hoặc popunder và navigate tới `http://auth.victim.test/login`.
3. Tái tạo ba transition release rồi re-block ngay quanh victim navigation,
   comparator navigation và low-clock navigation.
4. Navigate comparator frame tới `ajjjjjjj.attacker.test/ajjjjjjj`.
5. Navigate low-clock frame tới
   `00000000000000000000.attacker.test/ssleep/500`.
6. Chỉ đo thời gian comparator frame hoàn thành và áp dụng comparison cố định
   `result > 500`.

Không được thay holder count, hostname ordering, waits hoặc 500 ms threshold
sau khi đã xem timing.

## 3. Tiêu chí hoàn thành

Source code và giải thích của sinh viên phải trả lời được:

- vì sao `admin < ajj < app` dẫn tới hai scheduling outcome khác nhau;
- vì sao frame navigation được dùng để cạnh tranh với redirect navigation;
- vì sao low clock host phải nhỏ hơn mọi candidate theo thứ tự từ điển;
- vì sao kết quả là inference, không phải direct cross-origin read.

Attacker server và client không được tạo hoặc truy cập:

- cookie, body, header, DOM hoặc `Location` của victim;
- server log, DNS log, debug endpoint hoặc server-side verdict;
- role input hay đáp án kỳ vọng hard-code.

Ghi raw timing cho cả hai calibration role. Trial chỉ hoàn thành gần holder
expiry 360 giây là **inconclusive**, không phải evidence cho `result > 500`.

## 4. Evidence cần nộp

- Source code `attacker/server.js` và `attacker/public/poc.html` do sinh viên
  viết.
- Bảng timing cho các lượt `user` và `admin`, gồm cả outlier.
- Giải thích ngắn về fixed classifier và các trial inconclusive.
- Mô tả browser-observable event đã được đo.

## 5. Kiểm tra tự động

CP2 cố ý không có automated answer checker. Instructor review source để tìm
forbidden direct read và đối chiếu giải thích với timing evidence. Reference
PoC chỉ dùng để so sánh sau review, không phải CP2 submission.
