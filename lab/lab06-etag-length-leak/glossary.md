# Lab06 — Bảng thuật ngữ

## ETag (Entity Tag)
Validator cho một biểu diễn của tài nguyên. Lab dùng **weak ETag mặc định của Express**: `W/"<size_hex>-<hash>"`. `size_hex` = độ dài body ở hệ 16; nó đổi độ dài khi body vượt ranh giới hex (`0xfff → 0x1000`) → kênh phụ.

## Weak validator
ETag bắt đầu bằng `W/`, nghĩa là "đủ tương đương để dùng cache", không cần trùng từng byte.

## If-None-Match
Header request có điều kiện: browser gửi lại ETag đã cache để hỏi server tài nguyên có đổi không. **Độ dài của header này** chính là thứ bị rò.

## 304 Not Modified
Server trả về khi ETag khớp và request còn dưới giới hạn — bảo browser dùng lại body đã cache.

## 431 Request Header Fields Too Large
Server từ chối vì header request quá lớn. Node mặc định giới hạn ~16 KiB. Chênh 1 byte của `If-None-Match` (do body vượt `0x1000`) là thứ đẩy request qua giới hạn → 431.

## Cache-Control
Điều khiển cache. Victim **không set** header này → browser heuristic-cache và revalidate (gửi `If-None-Match`).

## SameSite (Lax) + ngoại lệ Lax-POST-2 phút
Cookie session không set `sameSite` → mặc định **Lax**: gửi kèm điều hướng top-level GET cross-site. Ngoại lệ "Lax-allowing-unsafe": cross-site **POST** top-level vẫn được gửi cookie nếu cookie mới tạo < 2 phút — điều kiện để CSRF `POST /new` chạy được từ site khác.

## Cross-site vs cross-origin
- **Origin** = scheme://host:port.
- **Site** = scheme + registrable domain (eTLD+1); port/subdomain không tính.
- `attacker.test` và `web.victim.test` khác site → **cross-site thật** → SameSite có hiệu lực. (Bản lab cũ `localhost:5006` vs `:5106` chỉ khác origin, cùng site → sai mô hình đe dọa.)

## CSRF (Cross-Site Request Forgery)
Ép browser nạn nhân gửi request thay đổi trạng thái tới victim. Ở đây: `POST /new` tạo note đệm trong session bot để nhồi kích thước response.

## XS-Leak (Cross-Site Leak)
Rò thông tin xuyên site qua hiệu ứng phụ browser mà **không đọc** response được bảo vệ. Ở đây: suy ra 431/200 qua `history.length`.

## history.length
Số entry trong lịch sử của một window. **Đọc được cross-origin.** Điều hướng thất bại (431) không tạo entry → `diff===2`; thành công → `diff===3`. Chromium cap 50.

## Blind oracle
Kênh chỉ trả tín hiệu hạn chế (431 hay không), không trả body/header.

## Padding — hai chiều
- **Response padding** (CSRF `POST /new`): nhồi note đệm để đẩy body search tới sát `0x1000`.
- **Request padding** (`pad` query, server bỏ qua): phình URL/request tới sát giới hạn header.

## Admin bot
Puppeteer giữ flag trong `browserContext` cô lập, ghé URL do người dùng nộp, rate-limit 3/phút. Bí mật chỉ tồn tại trong session bot.

## Evidence maturity (M0–M3)
Bốn mức "độ chín của bằng chứng" cho một lab:
- **M0 — thiết kế:** mô tả cơ chế + topology trên giấy (plan, `docs/upstream-diff.md`).
- **M1 — quan sát cơ chế:** tự tay thấy primitive chạy (CP1: ETag/`If-None-Match` trong DevTools).
- **M2 — đối chứng insecure/secure:** chạy cùng exploit lên bản lỗ hổng và bản vá, thấy khác nhau (CP2 rò flag ↔ CP3 rò 0).
- **M3 — hồi quy tự động + môi trường pin:** một lệnh chạy lại M2 tự động, ghi bằng chứng committed, gắn với input đã pin (`@sha256`, lockfile).

lab06 đạt **M3**: `./script.sh regression` → `evidence/regression/summary.json` (guard bởi `tests/evidence-contract.test.js`); môi trường pin trong `reproducibility.md`.
