# CP1 — Hiểu: Redirect topology tạo timing hypothesis

> Lab: `lab08-xss-leak-redireacts` · Đối tượng: `auth.victim.test/login`
> Bloom: Hiểu (Understand) · Thời lượng: 30–45 phút · Công cụ: browser container + DevTools Network
> Cần trước: — (bắt đầu từ đây) · Tiếp theo: [CP2-Apply.md](CP2-Apply.md)
> An toàn: Chỉ chạy trong Docker network cục bộ của lab. Không public victim, attacker hoặc DNS ra Internet.

---

## Mục tiêu

CP1 chưa chạy attacker và chưa kết luận role bí mật bằng oracle. Việc của CP1
là hiểu vì sao một redirect bình thường có thể trở thành giả thuyết XS-Leak:
Same-Origin Policy chặn attacker đọc response cross-origin, nhưng browser vẫn
phải schedule request tới hostname mà victim chọn.

Hết CP1, bạn phải giải thích được:

1. `user` và `admin` đi qua redirect chain nào khi điều hướng tới `/login`.
2. Ranh giới SOP chặn attacker đọc những gì.
3. Vì sao hostname redirect phụ thuộc role là topology nhạy cảm.
4. Vì sao thứ tự từ điển `admin < ajjjjjjj < app` tạo giả thuyết timing cho CP2.

Động từ chính của checkpoint này là **giải thích** và **trace**. Phần tự dựng
choreography, đo timing và phân loại trial nằm ở CP2/CP3.

## Chuẩn bị

Khởi động lab từ thư mục `src/lab08-xss-leak-redireacts/`:

```bash
docker compose up --build
```

Mở GUI browser tại:

```text
http://127.0.0.1:3001/vnc.html?autoconnect=true&resize=remote
```

Trong browser container, control plane là:

```text
http://auth.victim.test/lab
```

Host browser chỉ hiển thị noVNC viewer qua HTTP loopback. Các hostname `.test`
được truy cập bởi Chromium M138 bên trong container, không phải browser host.

Đăng nhập bằng hai account mô phỏng: `user / user` và `admin / admin`. Sau mỗi
lượt, dùng nút **Đăng xuất** để clear session đào tạo trước khi đổi account.

## Câu hỏi 1 — Redirect chain khác nhau ở đâu?

> Dự đoán trước khi thử. Nếu login encode role vào hostname, hai account sẽ có
> cùng origin bắt đầu nhưng khác hostname đích sau redirect.

Quan sát first-party navigation tới `http://auth.victim.test/login` bằng
DevTools Network. Ghi lại `Location` hoặc URL cuối cùng cho từng account:

```text
user  -> auth.victim.test/login -> app.victim.test/dashboard
admin -> auth.victim.test/login -> admin.victim.test/dashboard
```

Điểm cần hiểu: khác biệt không nằm ở response body để attacker đọc. Khác biệt
nằm ở **redirect destination** mà browser phải tự đi tiếp.

## Câu hỏi 2 — SOP chặn direct read, nhưng không chặn browser hành động

Từ attacker origin, JavaScript không được đọc:

- victim cookie;
- victim body;
- victim response header hoặc `Location`;
- victim DOM hoặc destination document.

SOP không có nghĩa là browser ngừng điều hướng. Khi victim trả redirect,
browser vẫn resolve hostname, xếp request vào hàng, mở hoặc chờ connection, rồi
hoàn tất navigation. XS-Leak tận dụng side effect của các hành động đó; nó
không biến attacker thành same-origin với victim.

## Câu hỏi 3 — Vì sao hostname ordering có thể tạo timing signal?

Lab giữ comparator của attacker ở giữa hai hostname victim theo thứ tự từ điển:

```text
admin.victim.test < ajjjjjjj.attacker.test < app.victim.test
```

Khi connection pool bị tạo áp lực, một request tới comparator
`ajjjjjjj.attacker.test/ajjjjjjj` có thể được schedule khác nhau tùy redirect
đích thật nằm trước hay sau comparator. CP1 chỉ cần gọi đúng giả thuyết:

- Nếu role là `admin`, redirect tới hostname đứng trước comparator.
- Nếu role là `user`, redirect tới hostname đứng sau comparator.
- Attacker chỉ hy vọng thấy khác biệt qua thời gian hoàn tất frame navigation,
  không đọc được dữ liệu victim.

Đây là một runtime hypothesis của Chromium M138-or-earlier, không phải bảo đảm
đa trình duyệt.

## Bài nộp

Nộp một ghi chú ngắn gồm:

1. Sơ đồ redirect chain cho `user` và `admin`.
2. Một đoạn giải thích SOP boundary: attacker không đọc cookie/body/header/DOM/
   `Location` của victim.
3. Giải thích vì sao role -> redirect hostname -> lexicographic scheduling có
   thể trở thành timing hypothesis.
4. Một câu phân biệt rõ: CP1 là nhận diện điều kiện leak, không phải chạy PoC.

## Tiêu chí PASS

- Gọi đúng hai redirect destination: `app.victim.test/dashboard` và
  `admin.victim.test/dashboard`.
- Nêu đúng thứ tự `admin < ajjjjjjj < app`.
- Không dùng server log, DNS log, debug endpoint hoặc dữ liệu victim làm bằng
  chứng.
- Không tuyên bố đã suy ra role bằng timing ở CP1.

## Câu hỏi thảo luận

1. Nếu cả hai role cùng redirect tới một hostname chung, giả thuyết timing ở
   CP1 còn gì để đo?
2. Vì sao “không đọc được response” chưa đủ để kết luận một flow không rò?
3. Nếu browser đổi connection scheduling ở phiên bản mới, phần nào của CP1 vẫn
   đúng và phần nào cần kiểm chứng lại?
