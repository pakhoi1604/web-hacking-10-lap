# Lab06 — Cross-Site ETag Length Leak (impossible-leak)

## Sử dụng có đạo đức

- Chỉ chạy lab trên máy cục bộ hoặc trong mạng Docker riêng.
- Không expose bất kỳ service nào ra Internet.
- Không áp dụng kỹ thuật này lên hệ thống bên ngoài khi chưa có cho phép bằng văn bản.
- Toàn bộ dữ liệu là tài liệu học tập cục bộ; mục tiêu là hiểu cơ chế và cách phòng thủ.

## Bối cảnh

Đây là bản port gần verbatim của thử thách **SECCON CTF 14 Quals — web/impossible-leak** (arkark), dựng thành lab **cross-site thật** trong Docker.

"Notes" là một web app riêng tư: mỗi session có danh sách note riêng, tìm kiếm theo chuỗi con. Admin bot giữ **flag trong session cô lập của chính nó**. Kẻ tấn công ở **site khác** (`attacker.test`) phải rò rỉ flag đó mà **không đọc được** response của victim.

## Topology (cross-site thật qua CoreDNS)

| Vai trò | Domain | IP nội bộ | Cổng |
|---|---|---|---|
| victim (web app) | `victim.test` | 172.29.240.20 | 3000 |
| attacker (exploit host) | `attacker.test` | 172.29.240.10 | 80 |
| admin bot (giữ flag) | `bot.test` | 172.29.240.21 | 1337 |
| CoreDNS | — | 172.29.240.53 | 53 |
| GUI Chromium (noVNC) | — | 172.29.240.30 | 3001 (expose 127.0.0.1) |

`attacker.test` và `victim.test` là **hai registrable domain khác nhau** → cross-site thật → SameSite cookie có hiệu lực. Network `internal: true` — không có Internet. Cửa duy nhất ra host là GUI browser tại `http://127.0.0.1:3001`.

## Cơ chế lộ lọt

Express bật **weak ETag mặc định** `W/"<size_hex>-<hash>"`. Độ dài ETag đổi **1 byte** khi kích thước body vượt ranh giới hex (`0xfff → 0x1000`). Vì không set `Cache-Control`, browser heuristic-cache + revalidate → lần điều hướng thứ 2 gửi lại `If-None-Match` (chính là ETag).

Chuỗi tấn công (chạy trong browser bot khi bot ghé `attacker.test`):

1. **CSRF `POST /new`** (cross-site, dùng ngoại lệ SameSite=Lax cho POST trong 2 phút) → tạo note đệm, nhồi **response** của search tới sát `0x1000`.
2. **`pad` query** phình **request** tới sát giới hạn header của Node (~16 KiB).
3. Điều hướng cùng URL **2 lần**: lần 2 gửi `If-None-Match`. Nếu ký tự đoán đúng → note flag khớp → body vượt `0x1000` → ETag (và `If-None-Match`) dài thêm 1 byte → request vượt giới hạn → **431**.
4. Đọc `window.history.length` (đọc được cross-origin): `diff===2` ⇒ 431 (trúng), `diff===3` ⇒ 200 (trượt).
5. Binary search ngưỡng `pad` + baseline `known+"X"`; lặp từng ký tự để rò `FLAG{...}`.

## Mission (checkpoint nhận thức theo Bloom)

Bốn checkpoint đi theo thang Bloom; bản đầy đủ ở `docs/CP1-Understand.md` … `CP4-Evaluate.md`.
Ánh xạ nhanh: trinh sát primitive → **CP1**; dựng+chạy oracle rò flag → **CP2**; mổ xẻ *vì sao*
oracle chạy được → **CP3**; bản vá + đối chứng → **CP4**.

- **CP1 — Hiểu (trinh sát):** dùng GUI Chromium + DevTools quan sát `ETag` weak size-hex và `If-None-Match` trên `victim.test`. Xem `docs/CP1-Understand.md`.
- **CP2 — Vận dụng (leak end-to-end):** nộp URL attacker cho bot; oracle cross-site rò từng ký tự flag. Xem `docs/CP2-Apply.md`. Trước khi nộp bot: **self-test cục bộ** (tạo note qua UI victim → mở attacker trong GUI → Start → panel rò đúng note).
- **CP3 — Phân tích (vì sao):** mổ xẻ oracle — `history.length` diff, đối chứng bỏ từng điều kiện, xử lý nhiễu (majority-vote / re-calibrate), góc nhìn phòng thủ. Không viết code mới. Xem `docs/CP3-Analyze.md`.
- **CP4 — Đánh giá (bản vá):** `defense/` (tắt ETag + `no-store` + `SameSite=Strict`); chạy lại exploit CP2 vào bản vá → rò 0 ký tự. Xem `docs/CP4-Evaluate.md`.

> **Biến thể B (mở rộng dạy học) — GET/điều hướng top-level, tàng hình.** Cùng leak ETag-length nhưng nhồi response bằng param GET `rpad` (victim reflect) thay vì CSRF POST: **không trồng note**, **không cửa Lax 2 phút** (cookie Lax gửi ở mọi điều hướng top-level GET). Chạy: mở `http://attacker.test/getnav?known=FLAG{` trong GUI rồi Start, hoặc nộp URL đó cho bot / đặt `EXPLOIT_PATH=/getnav`. Đối chiếu A vs B ở `docs/CP3-Analyze.md` (Câu hỏi 5). Bản vá CP4 vẫn chặn B.

> **Scope:** thứ duy nhất sinh viên viết lại là exploit `attacker/public/index.html`. `infra/bot/` là **admin nạn nhân** (giữ flag, ghé link) — hạ tầng cố định như `infra/dns/`, **không** sửa; sửa nó là phá mô hình đe dọa.

Độ chín bằng chứng: lab đạt **M3** (hồi quy tự động + môi trường pin). Một lệnh đối chứng insecure/secure: `./script.sh regression` → `evidence/regression/summary.json`. Xem `reproducibility.md` và mục "Evidence maturity (M0–M3)" trong `glossary.md`.

## Cách chạy nhanh

```bash
cd lab/lab06-etag-length-leak
docker compose up --build            # dựng toàn stack
# mở GUI (noVNC): http://127.0.0.1:3001/vnc.html?autoconnect=true&resize=remote
```

Xem `setup-lab-env.md` để biết yêu cầu tài nguyên và cách dừng.

## Tham chiếu

- Repo gốc: `https://github.com/arkark/my-ctf-challenges` → `challenges/202512_SECCON_CTF_14_Quals/web/impossible-leak`
- Blog: `https://blog.arkark.dev/2025/12/26/etag-length-leak`
- OWASP XS-Leaks Cheat Sheet: `https://cheatsheetseries.owasp.org/cheatsheets/XS_Leaks_Cheat_Sheet.html`
- MDN XS-Leaks: `https://developer.mozilla.org/en-US/docs/Web/Security/Attacks/XS-Leaks`
