# CP3: Loại bỏ Redirect Topology phụ thuộc bí mật

## 1. Mục tiêu kỹ thuật

CP3 sửa nguyên nhân của XS-Leak thay vì che timing signal. Victim không được
encode role state trong redirect hostname; authorization theo role phải diễn ra
sau một redirect destination chung.

## 2. Quy trình remediation

1. Chạy defense overlay, không sửa `victim/`:

   ```bash
   docker compose -f docker-compose.yml -f docker-compose.secure.yml up --build
   ```

   Overlay thay build context của service `victim` bằng `defense/`, không thêm
   service, port hoặc DNS alias.
2. Defense đưa mọi role tới `auth.victim.test/dashboard`, sau đó kiểm tra
   opaque server-side session và chọn content theo role trong cùng destination.
3. Giữ nguyên CP2 attacker choreography và comparison cố định 500 ms.
4. Lặp lại CP1 redirect mapping và CP2 timing experiment với secure variant.
5. Thêm regression test khẳng định mọi role hợp lệ nhận cùng `Location` từ
   `/login`.

## 3. Tiêu chí hoàn thành

- Login response của user và admin có một redirect destination chung.
- CP2 attacker không còn hostname ordering phụ thuộc role để suy ra.
- Remediation không dựa vào đổi threshold, holder count, scheduling waits hay
  attacker-side access control.
- Giải thích vì sao CORS, SameSite, COOP và cache headers chỉ là hardening hỗ
  trợ, không thay thế topology collapse.
- Có regression test chứng minh vulnerable flow khác Location còn defense flow
  có cùng Location.

## 4. Evidence cần nộp

- Redirect diagram trước/sau remediation.
- Secure-mode response evidence cho common `Location`.
- CP2 timing thu thập khi không đổi choreography.
- Remediation note ngắn và tên regression test.

## 5. Kiểm tra tự động

Chạy `npm test` để kiểm tra vulnerable fixture, defense contract và Compose
overlay. Chỉ claim evidence timing sau khi attacker choreography giữ nguyên và
trial được phân loại trung thực; topology equality là điều kiện pass tự động.
