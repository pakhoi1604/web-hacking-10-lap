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
- Tự xây dựng attacker end-to-end từ browser-observable side effect.
- Phân tích evidence timing nhiều mẫu mà không retune classifier.
- Đánh giá reference defense: loại bỏ redirect topology phụ thuộc bí mật.

## Khởi động môi trường

```bash
docker compose up --build
```

Mở GUI browser:

```text
http://127.0.0.1:3001/vnc.html?autoconnect=true&resize=remote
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

GUI host chỉ là noVNC HTTP viewer trên loopback. Bên trong viewer vẫn là
Chromium M138 của lab đang mở `http://auth.victim.test/lab`; không dùng browser
host để truy cập trực tiếp các hostname `.test`. Nếu canvas trắng, reload URL
viewer một lần hoặc chạy `docker compose restart browser`.

## Checkpoint 1 — Hiểu: nhận diện điều kiện leak

Sinh viên phân tích victim flow trước khi viết attacker. CP1 chỉ trace và giải
thích; chưa chạy PoC timing.

Yêu cầu nộp:

- sơ đồ redirect của `user` và `admin`;
- ranh giới same-origin giữa attacker và victim;
- giải thích vì sao direct read bị chặn nhưng role -> redirect hostname ->
  lexicographic scheduling vẫn tạo timing hypothesis;
- thứ tự `admin < ajjjjjjj < app`.

Đọc hướng dẫn chi tiết: [docs/CP1-Understand.md](docs/CP1-Understand.md).

## Checkpoint 2 — Áp dụng: tự xây attacker

Sinh viên sở hữu toàn bộ code runtime trong `attacker/`. Chỉ Dockerfile và
Docker Compose/DNS/browser configuration là hạ tầng do lab cung cấp. Sinh viên
phải tự viết lại:

- `attacker/server.js`: attacker-controlled HTTP behavior;
- `attacker/public/poc.html`: browser-side attack choreography;
- các static asset cần thiết cho attacker page.

Choreography phải giữ `SOCKETLIMIT = 255`, holders `sleep0`...`sleep254`,
`/360`, blocker `sleep1234`, comparator
`ajjjjjjj.attacker.test/ajjjjjjj`, low clock
`00000000000000000000.attacker.test/ssleep/500`, wait sequence
`20/100/20/100/100/500`, cache busting, `AbortController` cleanup và classifier
cố định `result > 500`.

Không được dùng server log, DNS log, observer/debug log,
cookie/body/header/DOM/`Location` của victim, role input, expected answer hoặc
server-side verdict làm oracle. Source attacker reference chỉ được dùng sau khi
đã tự làm hoặc khi instructor cho phép.

Yêu cầu nộp:

- source attacker do sinh viên viết;
- raw timing cho cả `user` và `admin`, gồm outlier/inconclusive trial;
- giải thích cơ chế inference và các browser-observable event được đo.

Đọc hướng dẫn chi tiết: [docs/CP2-Apply.md](docs/CP2-Apply.md).

## Checkpoint 3 — Phân tích: evidence và giới hạn oracle

Sinh viên phân tích dữ liệu timing đã thu bằng choreography CP2. CP3 không sửa
runtime và không chọn threshold mới; mọi kết luận vẫn đi qua classifier cố định
`result > 500`.

Yêu cầu nộp:

- bảng raw timing tối thiểu 20 mẫu/role;
- median, P05/P95, số outlier và số inconclusive;
- confusion matrix, type-I/type-II error theo classifier cố định;
- giải thích attacker-visible timing khác gì ground truth;
- ghi rõ Lab08 là M2, chưa có automated timing regression.

Đọc hướng dẫn chi tiết: [docs/CP3-Analyze.md](docs/CP3-Analyze.md).

## Checkpoint 4 — Đánh giá: reference defense

Sinh viên đánh giá bản defense đã ship trong `defense/` qua secure overlay.
CP4 không yêu cầu sửa `victim/`, `defense/`, attacker runtime, Compose hoặc DNS.

Yêu cầu nộp:

- redirect evidence trước/sau: vulnerable tách `admin.victim.test` /
  `app.victim.test`, defense dùng chung `auth.victim.test/dashboard`;
- giải thích opaque server-side session giữ authorization mà không encode role
  vào hostname;
- so sánh topology collapse với CORS, SameSite, COOP, cache headers và timing
  workaround;
- positive-control evidence cho `user` và `admin`.

Đọc hướng dẫn chi tiết: [docs/CP4-Evaluate.md](docs/CP4-Evaluate.md).

## Ràng buộc đánh giá

- Không retune holder count, hostname ordering, wait sequence hoặc threshold để
  tạo kết quả mong muốn.
- Không coi trial chỉ hoàn thành gần holder expiry là evidence cho oracle.
- Không coi fixture startup là exploit reproduction.
- CORS, SameSite, COOP và cache header chỉ là hardening hỗ trợ; chúng không
  thay thế core fix ở CP4.
- Không claim static contract test là automated timing regression; Lab08 vẫn là
  M2.

## Kiểm tra nền tảng

```bash
npm test
docker compose config
```

Các lệnh này chỉ xác minh fixture/source/docs contract. Chúng không tự chấm
phần timing evidence, attacker implementation hoặc đánh giá remediation của
sinh viên.
