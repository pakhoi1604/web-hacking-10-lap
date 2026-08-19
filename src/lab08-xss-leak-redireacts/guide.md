# Lab08: XS-Leak qua Redirect Host

## Sử dụng có đạo đức

- Chỉ chạy lab trên Docker network cục bộ được cung cấp.
- Không public port của victim, attacker hoặc DNS ra Internet.
- Không áp dụng kỹ thuật này lên website, tài khoản hoặc browser của người khác.
- Mọi role, cookie và kết quả trong lab đều là dữ liệu đào tạo.

## Mục tiêu học tập

- Hiểu redirect chain và browser connection management có thể tạo side-channel.
- Nhận thức Same-Origin Policy vẫn có lỗ hổng suy diễn dù attacker không đọc
  được response body.
- Tự xây dựng attacker end-to-end từ các browser-observable side effect.
- Vá nguyên nhân: loại bỏ redirect topology phụ thuộc bí mật.

## Khởi động môi trường

```bash
docker compose up --build
```

Mở GUI browser:

```text
https://127.0.0.1:3001/
```

Trong browser container, control plane là:

```text
http://auth.victim.test/lab
```

Đăng nhập bằng một trong hai account mô phỏng: `admin / admin` hoặc
`user / user`. Login đưa bạn tới dashboard tương ứng; chỉ dùng các account này
trong Docker network của lab: `admin.victim.test/dashboard` hoặc
`app.victim.test/dashboard`.

Docker Compose, DNS, Chromium M138 và browser GUI là hạ tầng do lab cung cấp.
Không thay image browser, network, DNS hoặc Docker configuration trong lúc làm
checkpoint.

## Checkpoint 1 — Nhận diện điều kiện leak

Sinh viên phải phân tích victim flow trước khi viết attacker.

Yêu cầu nộp:

- sơ đồ redirect của `user` và `admin`;
- ranh giới same-origin giữa attacker và victim;
- giải thích vì sao direct read bị chặn nhưng redirect topology vẫn có thể tạo
  tín hiệu để suy diễn.

Đọc hướng dẫn chi tiết: [docs/CP1.md](docs/CP1.md).

## Checkpoint 2 — Tự xây attacker

Sinh viên sở hữu toàn bộ code runtime trong `attacker/`. Chỉ Dockerfile và
Docker Compose/DNS/browser configuration là hạ tầng do lab cung cấp. Sinh viên
phải tự viết lại:

- `attacker/server.js`: attacker-controlled HTTP behavior;
- `attacker/public/poc.html`: browser-side attack choreography;
- các static asset cần thiết cho attacker page.

Không được dùng server log, DNS log, victim data hoặc server-side verdict làm
oracle. Source attacker reference chỉ được dùng sau khi đã tự làm hoặc khi
instructor cho phép.

Yêu cầu nộp:

- source attacker do sinh viên viết;
- raw timing cho cả `user` và `admin`, gồm outlier/inconclusive trial;
- giải thích cơ chế inference và các browser-observable event được đo.

Đọc hướng dẫn chi tiết: [docs/CP2.md](docs/CP2.md).

## Checkpoint 3 — Vá và phản chứng attack

Sinh viên phải sửa victim flow để role không còn quyết định redirect hostname,
sau đó giữ nguyên attacker choreography để kiểm tra attack mất tín hiệu.

Yêu cầu nộp:

- secure redirect design và source thay đổi;
- evidence trước/sau remediation;
- regression test bảo đảm mọi role có cùng redirect destination;
- remediation note giải thích vì sao đây là topology fix, không phải timing
  workaround.

Đọc hướng dẫn chi tiết: [docs/CP3.md](docs/CP3.md).

## Ràng buộc đánh giá

- Không retune holder count, hostname ordering, wait sequence hoặc threshold để
  tạo kết quả mong muốn.
- Không coi trial chỉ hoàn thành gần holder expiry là evidence cho oracle.
- Không coi fixture startup là exploit reproduction.
- CORS, SameSite, COOP và cache header chỉ là hardening hỗ trợ; chúng không
  thay thế core fix ở CP3.

## Kiểm tra nền tảng

```bash
npm test
docker compose config
```

Các lệnh này chỉ xác minh fixture/source contract. Chúng không tự chấm phần
phân tích, attacker implementation hoặc remediation của sinh viên.
