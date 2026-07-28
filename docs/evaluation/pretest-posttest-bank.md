# E.2 — Ngân hàng đề kiểm tra trước–sau

> Thiết kế sẵn, chưa thực thi. Cặp pre/post **đồng dạng**: cùng cấu trúc nhận thức, khác bề mặt để đo gain mà không rò rỉ đáp án. Mỗi đề gồm: đề (stem), loại, khóa chấm, ánh xạ CP.

## Lab 01 — Successful Errors (Blind SSTI)

### L1-Q1 — CP1 / MCQ
- **Pre:** Trong Blind SSTI "render rỗng", kênh trích xuất dữ liệu thực sự là gì? (A) DOM trả về; (B) thông báo lỗi/exception; (C) header `Set-Cookie`; (D) mã trạng thái 200.
- **Post:** Ứng dụng luôn trả chuỗi cố định khi render. Yếu tố nào vẫn cho phép suy ra giá trị biểu thức? (A) body kết quả; (B) đường xử lý lỗi; (C) TLS certificate; (D) favicon.
- **Khóa:** Pre = **B**; Post = **B**. Nêu đúng: kết quả bị ẩn nhưng nhánh lỗi vẫn phụ thuộc evaluation.

### L1-Q2 — CP2 / Dự đoán kết quả
- **Pre:** Gửi `{{ 7*'7' }}` rồi `{{ 7/'0' }}`. Dự đoán mã trạng thái mỗi payload và kết luận về engine.
- **Post:** Gửi `{{ 'a'*3 }}` rồi `{{ 1/0 }}`. Dự đoán mã trạng thái mỗi payload và kết luận về engine.
- **Khóa:** Payload nhân chuỗi → 200 (Python cho phép); payload chia lỗi → 500 (`TypeError`/`ZeroDivisionError`); kết luận Jinja2/Python.

### L1-Q3 — CP3 / Phân tích payload
- **Pre:** Cho payload `[].index(...os.popen("cat flag").read())`. Giải thích vì sao flag lộ ra và chỉ rõ đâu là attacker-visible, đâu là ground truth.
- **Post:** Cho payload dùng `lipsum|attr("\x5f\x5fgl\x6fbals\x5f\x5f")` vượt lọc. Giải thích từng thành phần và tách attacker-visible vs ground truth.
- **Khóa:** `ValueError "... is not in list"` ép giá trị vào chuỗi lỗi (attacker-visible = response HTTP); vị trí flag / log server = ground truth. Post: giải thích hex + `attr` lách denylist.

### L1-Q4 — CP4 / Phân loại biện pháp
- **Pre:** Đổi `str(e)` thành thông báo lỗi rút gọn. Vá gốc hay che triệu chứng? Vì sao?
- **Post:** Thêm WAF chặn từ khóa `os`, `globals`. Vá gốc hay che triệu chứng? Vì sao?
- **Khóa:** Cả hai là **che triệu chứng**. Vá gốc = không tạo template source từ input (`render_template` với dữ liệu tĩnh) / `SandboxedEnvironment`. Lập luận: kênh Boolean/oracle vẫn còn.

## Lab 06 — Cross-Site ETag Length Leak

### L6-Q1 — CP1 / MCQ
- **Pre:** ETag về bản chất là gì? (A) mã phiên bản bí mật; (B) validator HTTP của representation; (C) session token; (D) CSRF token.
- **Post:** Vì sao secret không nằm trực tiếp trong ETag mà vẫn rò rỉ? (A) ETag chứa mật khẩu; (B) predicate đổi kích thước body → đổi số chữ số phần độ dài ETag; (C) ETag mã hóa cookie; (D) trình duyệt gửi secret.
- **Khóa:** Pre = **B**; Post = **B**.

### L6-Q2 — CP2 / Dự đoán oracle
- **Pre:** Miss có body 4095 byte (`0xfff`), ETag 35 byte. Hit thêm Δ byte vượt 4096. Dự đoán độ dài phần hex của ETag ở hit và số chữ số tăng thêm.
- **Post:** Đối thủ chọn B = 16² − 1 = 255 (`0xff`). Hit vượt 256. Dự đoán ETag hit chuyển từ mấy chữ số hex sang mấy chữ số.
- **Khóa:** Pre: hit → 4 chữ số hex (`0x1000`), tăng 1 ký tự, ETag 36 byte. Post: từ 2 chữ số (`ff`) sang 3 chữ số (`100`), tăng 1.

### L6-Q3 — CP3 / Phân tích kênh kề
- **Pre:** Giải thích chuỗi: sai khác 1 byte ETag → `If-None-Match` → 431 → history delta. Đâu là attacker-visible, đâu là ground truth?
- **Post:** Cho R_miss(p) ≤ H < R_hit(p). Giải thích vì sao chỉ nhánh hit bị 431 và attacker suy ra bit ra sao. Tách attacker-visible vs ground truth.
- **Khóa:** Attacker-visible = history delta (2 vs 3) và bit suy ra; ground truth = body length, ETag, `If-None-Match`, 431. Nêu đúng vai trò threshold H khuếch đại 1 byte thành 2 trạng thái.

### L6-Q4 — CP4 / Phân loại biện pháp
- **Pre:** Tăng `maxHeaderSize` để tránh 431. Vá gốc hay che triệu chứng?
- **Post:** Thêm jitter/độ trễ ngẫu nhiên vào response. Vá gốc hay che triệu chứng?
- **Khóa:** Cả hai **che triệu chứng** (chỉ dời threshold / không ảnh hưởng history oracle rời rạc). Vá gốc = `private, no-store` + không phát ETag cho route riêng tư, hoặc ETag opaque độ dài cố định + chặn cross-site POST.

## Lab 08 — XS-Leak: Leaking Cross-Origin Redirects

### L8-Q1 — CP1 / MCQ
- **Pre:** "XSS" trong tên XSS-Leak nghĩa là gì? (A) Cross-Site Scripting; (B) Cross-Site-Subdomain Leak; (C) XML Style Sheet; (D) Extended SSRF.
- **Post:** Kênh kề của kỹ thuật này dựa trên đâu? (A) thời gian cấp socket trong connection pool; (B) đọc header `Location`; (C) CORS; (D) localStorage.
- **Khóa:** Pre = **B**; Post = **A**.

### L8-Q2 — CP2 / Dự đoán oracle
- **Pre:** Thứ tự `admin.victim.test < ajj.attacker.test < app.victim.test`. Nếu redirect là `admin`, dự đoán probe `ajj` nhanh hay chậm?
- **Post:** Cùng thứ tự. Nếu redirect là `app`, dự đoán probe `ajj` nhanh hay chậm? Giải thích theo comparator port/scheme/host.
- **Khóa:** Pre: redirect `admin` thắng đua → probe `ajj` bị trễ (chậm). Post: redirect `app` đứng sau → probe được cấp socket sớm (nhanh). Nêu comparator so host khi port/scheme cố định.

### L8-Q3 — CP3 / Phân tích + thống kê
- **Pre:** Cho P95_fast, P05_delay. Viết công thức ngưỡng và giải thích vì sao cần ≥ 20 mẫu/role thay vì 1 mẫu.
- **Post:** Cho một confusion matrix rỗng (khuôn). Giải thích cách tính accuracy và vì sao cần negative control/baseline. Tách attacker-visible vs ground truth.
- **Khóa:** threshold = (P95_fast + P05_delay) / 2. Nêu: 1 mẫu nhiễu, cần median + phân vị. Attacker-visible = timing probe; ground truth = redirect host ở observer.

### L8-Q4 — CP4 / Phân loại biện pháp
- **Pre:** Thêm `X-Frame-Options`/COOP. Có xóa được oracle hostname không? Vì sao?
- **Post:** Đổi mọi role redirect về `portal.victim.test`. Vá gốc hay che triệu chứng? Vì sao?
- **Khóa:** Pre: **không đủ** — chỉ defense-in-depth, vẫn còn ánh xạ role→hostname. Post: **vá gốc** — collapse redirect topology xóa quan hệ secret–hostname.

## Template mẫu stem cho bảy lab còn lại (L2–L5, L7, L9, L10)

Thay các biến `<...>` bằng chi tiết đặc thù của lab (oracle, kênh kề, root cause), giữ nguyên cấu trúc nhận thức để bảo đảm đồng dạng pre/post.

| CP | Loại | Khuôn stem |
|----|------|------------|
| CP1 | MCQ / khái niệm | "Trong `<lab>`, kênh tín hiệu thực sự mà đối thủ quan sát được là `<?>`" — 4 lựa chọn, một đúng là `<kênh kề đúng>`. |
| CP2 | Dự đoán oracle/kết quả | "Cho đầu vào `<payload/cấu hình>`, dự đoán `<đầu ra: status/timing/độ dài>` và kết luận `<trạng thái/engine/nhánh>`." |
| CP3 | Phân tích + tách bằng chứng | "Giải thích chuỗi `<secret → signal → oracle>`; chỉ rõ đâu là attacker-visible, đâu là ground truth." |
| CP4 | Phân loại biện pháp | "Biện pháp `<mitigation>` là vá nguyên nhân gốc hay che triệu chứng? Nêu invariant bị phá và bằng chứng hồi quy cần có." |
