# CP3: Loại bỏ Redirect Topology phụ thuộc bí mật

## 1. Mục tiêu kỹ thuật

CP3 sửa nguyên nhân của XS-Leak thay vì che timing signal. Victim không được
encode role state trong redirect hostname; authorization theo role phải diễn ra
sau một redirect destination chung.

## 2. Quy trình remediation

1. Thêm secure variant cho victim flow: mọi role nhận cùng login redirect
   destination, ví dụ một landing host chung.
2. Chuyển role-specific authorization và content selection ra sau common
   landing step.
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
- Có regression test fail ở insecure flow và pass ở secure flow.

## 4. Evidence cần nộp

- Redirect diagram trước/sau remediation.
- Secure-mode response evidence cho common `Location`.
- CP2 timing thu thập khi không đổi choreography.
- Remediation note ngắn và tên regression test.

## 5. Kiểm tra tự động

CP3 đang chờ secure-mode implementation trong fixture Lab08 hiện tại. Không
được claim CP3 hoàn thành cho đến khi secure variant và regression test tồn tại.
