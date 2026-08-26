# CP4 — Đánh giá: reference defense và các phương án vá

> Lab: `lab08-xss-leak-redireacts` · Bản vá tham chiếu: `defense/` qua `docker-compose.secure.yml`
> Bloom: Đánh giá (Evaluate) · Thời lượng: 40–60 phút · Công cụ: secure overlay, DevTools/Network, đọc defense contract
> Cần trước: [CP3-Analyze.md](CP3-Analyze.md) · Tiếp theo: — (kết thúc)
> An toàn: CP4 đánh giá bản defense đã ship trong Docker lab cục bộ. Không deploy hoặc thử kỹ thuật ngoài lab.

---

## Mục tiêu

CP4 không yêu cầu bạn sửa runtime. Repo đã có reference defense trong `defense/`
và secure overlay thay service `victim` bằng bản đó. Việc của bạn là đánh giá:
bản vá chặn đúng nguyên nhân chưa, bằng chứng nào chứng minh điều đó, và vì sao
các workaround như CORS/SameSite/COOP/cache/timing không thay thế topology fix.

Động từ chính là **đánh giá** và **biện minh quyết định**. Nếu bạn muốn tự viết
bản vá khác, làm ngoài checkpoint này; bài nộp CP4 vẫn phải dựa trên reference
defense đã ship.

## Chạy reference defense

Từ thư mục `src/lab08-xss-leak-redireacts/`:

```bash
docker compose -f docker-compose.yml -f docker-compose.secure.yml up --build
```

Overlay build `defense/` thay cho service `victim`. Nó không thêm service mới,
không public thêm port và không yêu cầu sửa `victim/` hoặc `defense/` trong lúc
làm checkpoint.

Quan sát login của hai role hợp lệ:

```text
user  -> auth.victim.test/login -> auth.victim.test/dashboard
admin -> auth.victim.test/login -> auth.victim.test/dashboard
```

Trong defense, role authorization diễn ra server-side từ opaque session. Role
không còn được encode vào redirect hostname.

## Câu hỏi 1 — Bản vá chặn mắt xích nào?

Reference defense chọn topology collapse: mọi role hợp lệ đi tới một common
destination `auth.victim.test/dashboard`. Vì redirect hostname không còn phụ
thuộc secret role, comparator `ajjjjjjj.attacker.test/ajjjjjjj` không còn đứng
giữa hai đích role-specific để tạo tín hiệu.

Đánh giá bằng ba câu:

1. Trước defense, secret role ảnh hưởng đến hostname nào?
2. Sau defense, secret role còn ảnh hưởng đến redirect hostname không?
3. Nếu attacker giữ nguyên choreography CP2 và classifier `result > 500`, nó
   còn đo được topology khác biệt nào?

## Câu hỏi 2 — Vì sao đây là fix gốc, không phải timing workaround?

So sánh topology collapse với các lớp hardening khác:

| Biện pháp | Giá trị | Vì sao không thay thế topology fix |
| --- | --- | --- |
| CORS | Giảm quyền đọc cross-origin qua fetch/XHR | Oracle này không cần đọc response body |
| SameSite | Hạn chế cookie trong một số ngữ cảnh cross-site | Không xóa việc redirect hostname encode role nếu request hợp lệ vẫn tới `/login` |
| COOP/COEP | Cô lập browsing context tốt hơn | Không tự bảo đảm connection scheduling không còn side effect |
| Cache headers | Giảm một số kênh phụ cache/timing | Không sửa nguyên nhân role -> hostname |
| Jitter/timing delay | Làm nhiễu đo thời gian | Có thể bị vượt qua bằng nhiều mẫu hoặc retune, và không hợp lệ trong lab này |

Các lớp trên có thể hữu ích như hardening. CP4 yêu cầu bạn đánh giá vì sao
chúng không đủ nếu role vẫn quyết định redirect hostname.

## Câu hỏi 3 — Positive controls cần giữ

Một defense tốt không chỉ làm attacker “im”; nó vẫn phải giữ workflow hợp lệ:

- `user / user` đăng nhập được.
- `admin / admin` đăng nhập được.
- Cả hai redirect tới `auth.victim.test/dashboard`.
- Dashboard vẫn render content theo role bằng server-side authorization.
- Forged hoặc invalid session không được tự chọn role.

Nếu defense làm mất login hoặc làm mọi role thành cùng nội dung, đó không phải
bản vá đạt yêu cầu. Đó là làm hỏng chức năng.

## Bằng chứng tự động và giới hạn

`tests/defense-contract.test.js` kiểm tra reference defense bằng static/source
contract và HTTP-level behavior cục bộ:

- `/login` của `user` và `admin` có cùng destination;
- dashboard positive controls vẫn hoạt động;
- forged cookie bị reject;
- overlay chỉ thay build context của service victim;
- defense không thêm timing primitive mới.

Các test này chứng minh topology defense contract. Chúng không tự động tái tạo
timing oracle của Chromium; Lab 8 vẫn giữ mức M2.

## Bài nộp

Nộp:

1. Redirect evidence trước/sau: vulnerable có `admin.victim.test` hoặc
   `app.victim.test`; defense dùng chung `auth.victim.test/dashboard`.
2. Giải thích vì sao opaque server-side session giữ authorization nhưng không
   encode role vào hostname.
3. Bảng đánh giá topology collapse so với CORS/SameSite/COOP/cache/timing
   workaround.
4. Positive-control evidence cho `user` và `admin`.
5. Một câu giới hạn: contract test không phải automated timing regression.

## Tiêu chí PASS

- Không yêu cầu sửa `victim/`, `defense/`, Compose, DNS hoặc attacker runtime.
- Đánh giá bản `defense/` đã ship qua secure overlay.
- Gọi đúng common destination `auth.victim.test/dashboard`.
- Phân biệt được “chặn nguyên nhân topology” với “làm nhiễu timing”.
- Không claim Lab 8 đạt M3 hoặc cross-browser reproducibility.

## Câu hỏi thảo luận

1. Nếu chỉ thêm jitter nhưng giữ role-specific hostname, attacker kiên trì lấy
   nhiều mẫu có còn cơ hội suy diễn không?
2. Vì sao positive control quan trọng ngang với negative result của attacker?
3. Trong báo cáo bảo mật thực tế, bạn sẽ mô tả residual risk của bản vá này như
   thế nào?
