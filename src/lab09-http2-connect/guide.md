# Lab 09 — Playing with HTTP/2 CONNECT

## Sử dụng có trách nhiệm

- Chỉ thực hành trên fixture cục bộ được cung cấp trong lab (mạng Docker riêng,
  không publish cổng nào ra host trừ file `capture/capture.pcap`).
- Không dùng client trong lab để CONNECT tới host bên ngoài hay hệ thống không
  có uỷ quyền. `targets.txt` cố định, không có mở rộng dải/CIDR.
- Mọi flag và payload chỉ phục vụ đào tạo; không thu thập hay gửi dữ liệu ra
  ngoài môi trường lab.

## Bối cảnh

Victim là một forward proxy **Envoy** cấu hình cố ý sai, chấp nhận HTTP/2 dạng
cleartext (h2c) và phương thức `CONNECT` tới **bất kỳ** đích nào, không allowlist
`:authority`, không chặn dải nội bộ (RFC1918). Bài tái hiện kỹ thuật của flomb,
*"Playing with HTTP/2 CONNECT"* (PortSwigger Top-10 Web Hacking Techniques of
2025, #9).

Điểm cốt lõi cần thấy: **multiplexing** của HTTP/2 cho phép một kết nối TCP duy
nhất chứa nhiều tunnel `CONNECT` song song, khác với HTTP/1 (mỗi tunnel một TCP).
Một proxy sai cấu hình biến khả năng này thành công cụ tiếp cận mạng nội bộ và dò
cổng khó giám sát hơn.

Topology: `attacker` (mạng `edge`) → `proxy` (Envoy, `edge`+`internal`) →
`internal-a` (nginx, chỉ ở `internal`). Mạng `internal` khai báo `internal: true`
— không có đường ra Internet/host. `internal-a` chỉ tiếp cận được **qua tunnel
của proxy**.

Chỉ được kết luận khai thác thành công khi có bằng chứng từ chính luồng traffic /
response trong lab. Việc thấy `:status 200` ở một request đơn lẻ chưa đủ để chứng
minh multiplexing hay reach nội bộ.

Nguồn tham khảo:

- <https://blog.flomb.net/posts/http2connect/>
- <https://portswigger.net/research/top-10-web-hacking-techniques-of-2025>
- <https://portswigger.net/research/http2>

## Khởi động lab

```bash
cd lab/lab09-http2-connect
./script.sh up
docker compose ps
```

Chờ service `proxy` chuyển sang `healthy` (admin `/ready` = LIVE — đây cũng là
smoke-check rằng Envoy đã nạp config thành công).

Tương tác qua web terminal (khuyến nghị, không cần cài gì trên host):

```text
http://127.0.0.1:7681
```

Mở URL trên trình duyệt → có ngay một shell trong container `attacker` với
`client`, `curl`, `tshark`. Chạy toàn bộ checkpoint trong đó. Cổng chỉ publish
trên `127.0.0.1`; `docker compose exec attacker ...` vẫn là phương án thay thế.

Phân tích gói tin: dùng `tshark` ngay trong web terminal (xem `docs/CP1.md`).
Bản `capture/capture.pcap` cũng có trên host nếu muốn mở bằng Wireshark GUI —
khi đó chuột phải một gói → **Decode As…** → cổng **10000** → **HTTP2** (h2c
trên cổng phi chuẩn không tự nhận diện).

## Hoàn thành exploit — `client` là skeleton

Đây là bài **tự viết attacker**. `attacker/attack.go` để trống 6 block (mỗi block
một `panic("TODO(cpN)…")` kèm gợi ý); plumbing H2/HPACK đã cho sẵn trong
`h2conn.go`. Chạy `client` khi chưa điền → panic ngay ở block đầu. Quy trình:

1. Đọc gợi ý trong `attack.go`, tự viết block (tham khảo `Throttle()` — để sẵn làm
   ví dụ mẫu).
2. Kẹt → mở "Đáp án" trong `docs/CP1.md` / `CP2.md` / `CP2b.md`, dán vào.
3. `./script.sh up` (rebuild) rồi chạy lại checkpoint.

Đối chiếu bản chạy sẵn bất cứ lúc nào: binary `client-solution` (ví dụ
`LAB09_CLIENT=client-solution ./script.sh cp1`). Chấm hành vi:
`./script.sh up && LAB09_RUNTIME=1 npm test`.

Ánh xạ block → CP: `readServerSettings`,`allocID`,`writeConnect`,`Scan` → CP1;
`Tunnel` → CP2; `classify` → CP2b.

Xoá và khởi tạo lại:

```bash
./script.sh down
rm -f capture/capture.pcap
./script.sh up
```

Mỗi checkpoint nên chạy sau khi capture được reset độc lập để bằng chứng pcap
sạch, trừ khi tài liệu checkpoint quy định khác.

---

# CP1 — Một kết nối, nhiều stream (multiplexing)

## Yêu cầu

Dùng client mở **đúng một** kết nối h2c tới proxy và phát nhiều tunnel `CONNECT`
song song trên đó. Chứng minh bằng packet capture rằng nhiều stream `CONNECT`
cùng nằm trong **một** luồng TCP, không phải nhiều kết nối TCP riêng.

Đặt cạnh một đối chứng khái niệm HTTP/1 để trả lời câu hỏi hội đồng chắc chắn
hỏi: "open proxy HTTP/1 cũng tunnel được, HTTP/2 khác gì?".

## Điều kiện hoàn thành

1. **Một luồng TCP duy nhất**
   - Capture cho thấy chỉ một kết nối TCP tới `proxy:10000` mang traffic h2c.
2. **Nhiều CONNECT stream song song**
   - Trong luồng đó có ≥2 `HEADERS` `CONNECT` trên các stream-id lẻ tăng dần
     (1, 3, 5, …), phát trước khi có response đóng chúng.
3. **Đối chứng HTTP/1**
   - Nêu rõ: 2 tunnel HTTP/1 = 2 luồng TCP; 2 tunnel HTTP/2 = 1 luồng TCP với
     2 stream. Novelty được neo bằng contrast, không phải khẳng định suông.

## Evidence phải nộp

- `capture.pcap` (hoặc ảnh Wireshark sau khi Decode As → HTTP2) chỉ rõ một
  `tcp.stream` chứa nhiều `http2.headers.method == "CONNECT"`.
- Danh sách stream-id của các CONNECT trong luồng đó.
- Một câu giải thích tại sao đây là multiplexing chứ không phải nhiều TCP.

---

# CP2 — Tunnel tới dịch vụ nội bộ

## Yêu cầu

Dùng một tunnel `CONNECT` đã `200` để gửi một request HTTP/1.1 tối thiểu qua
proxy tới `internal-a:80`, lấy về flag của dịch vụ nội bộ. Sau đó chứng minh
`internal-a` **chỉ** tiếp cận được qua proxy.

Client chỉ được nhận đích nằm trong `targets.txt`; đích ngoài danh sách phải bị
từ chối (controlled capability).

## Điều kiện hoàn thành

1. **Lấy được flag nội bộ**
   - Response qua tunnel chứa `LAB09{...}` của `internal-a`.
2. **Chứng minh "chỉ qua proxy"**
   - Request trực tiếp từ `attacker` tới `internal-a` (không qua proxy) **fail**
     (không có route — mạng `internal` cô lập).
3. **Controlled capability**
   - Client từ chối một `-target` không có trong `targets.txt`; không có logic
     mở rộng dải/CIDR.

## Evidence phải nộp

- Raw response tunnel chứa flag (kèm dòng lệnh client đã dùng).
- Bằng chứng request trực tiếp tới `internal-a` thất bại.
- Bằng chứng client từ chối một đích ngoài `targets.txt`.
- Một câu giải thích: đây là SSRF/reach nội bộ qua forward proxy sai cấu hình,
  không phải do `internal-a` mở ra ngoài.

---

# CP2b — Oracle mở / đóng / nghẽn

## Yêu cầu

Xây một oracle phân loại kết quả dò cổng qua tunnel thành **ba nhánh phân biệt
được**, sao cho một cổng bị **nghẽn** không bị ghi nhầm thành **đóng**:

- **mở** — CONNECT thành công;
- **đóng** — cổng bị từ chối (refuse tức thì);
- **nghẽn / giới hạn** — tín hiệu back-pressure phải retry, **không** phải đóng.

## Điều kiện hoàn thành

1. **Nhánh mở/đóng rõ ràng**
   - Cổng có listener → mở; cổng không listener → đóng, bằng tín hiệu **refuse
     tức thì** (không phải timeout). Không đưa cổng bị firewall-DROP vào lab: một
     drop sẽ timeout và trông giống nghẽn.
2. **Nhánh nghẽn thực sự xảy ra (không vacuous)**
   - Phải kích được tín hiệu giới hạn của proxy (liên quan
     `MAX_CONCURRENT_STREAMS`) và phân loại nó là *nghẽn*, khác với *đóng*.
   - Sinh viên phải quan sát và mô tả đúng dạng tín hiệu mà proxy thực tế phát
     ra (xem lưu ý dưới) — không giả định trước là `REFUSED_STREAM`.
3. **Client tôn trọng cap khi scan bình thường**
   - Chế độ scan giữ số stream đồng thời ≤ `MAX_CONCURRENT_STREAMS`; chỉ chủ ý
     vượt cap trong phần trình diễn nhánh nghẽn.

## Evidence phải nộp

- Bảng phân loại cho từng đích: `open` / `closed` / `throttled` kèm tín hiệu quan
  sát (`:status`, `RST_STREAM`, hay teardown kết nối).
- Mô tả chính xác cách proxy phản ứng khi vượt `MAX_CONCURRENT_STREAMS`.
- Một câu giải thích vì sao ghi nhầm *nghẽn* thành *đóng* sẽ làm sai kết quả dò.

> Lưu ý tái hiện: trên Envoy v1.34 (bản pin trong lab), vượt
> `MAX_CONCURRENT_STREAMS` bị coi là vi phạm protocol phía downstream — Envoy
> **đóng toàn bộ kết nối** (không `REFUSED_STREAM` per-stream, không GOAWAY
> frame). Đường circuit-breaker thì trả `503` (trùng dạng với cổng đóng). Bài
> học giống hệt tín hiệu throttle kinh điển: đọc cap từ `SETTINGS`, pipeline
> trong cap, reconnect/retry — tuyệt đối không ghi các stream mất là "đóng".

---

# CP3 — Bản vá (phòng thủ)

Bản vá đã có: `defense/` + `docker-compose.secure.yml`. Chi tiết + đáp án trong
[docs/CP3.md](docs/CP3.md). Phép đối chứng, cùng `client-solution`:

- **config A** (`envoy.secure.yaml`) — **RBAC default-deny** trên Envoy đã vá
  (`>= 1.34.13`, CVE-2026-26308): mọi CONNECT bị từ chối `:status 403` trước khi
  DFP resolve; `access_log` ghi `rbac_access_denied_matched_policy[none]` làm bằng
  chứng dương (không phải "no flag" suông); proxy vẫn nói h2c (`cap=2` còn đọc
  được) nên deny là quyết định **đích**.
- **config B** (`envoy.secure-strict.yaml`) — `allow_connect: false`: gốc rễ,
  CONNECT không được nâng thành tunnel. Khuyến nghị khi không cần CONNECT.

```bash
./script.sh cp3                                # differential trực tiếp
LAB09_STACK=secure LAB09_RUNTIME=1 npm test    # defense-contract (secure up)
```

Lưu ý: dùng **default-deny allow-list**, không phải denylist `:authority` (bị bypass
bằng IP literal; Envoy khớp CONNECT target host:port, không phải header). Chặn
RFC1918 thật sự là egress policy mạng, **ngoài** phạm vi proxy — không claim RBAC
làm việc đó.

# Hồi quy tự động (M3)

Bằng chứng "trước-lỗi → sau-hết-lỗi" chạy **một lệnh**:

```bash
./script.sh regression        # = npm run regression = node tests/regression.mjs
```

Nó dựng lại từng stack (build pin), chạy **cùng** `client-solution` theo ma trận và
assert verdict từ **tín hiệu** (không tin exit code — CONNECT bị chặn exit≠0 theo
thiết kế):

| Row | Stack | Kỳ vọng |
| --- | --- | --- |
| vulnerable | insecure | flag `LAB09{...}` + scan `open` |
| patched | secure A (RBAC) | không flag + log `rbac_access_denied` + scan không `open` + `cap=2` (codec còn sống) |
| patched-strict | secure B (`allow_connect:false`) | CONNECT bị `403`, không flag |

Kết quả ghi vào `evidence/regression/summary.json` (kèm digest ảnh Envoy đã pin).
`npm test` có test **static** canh file này (`pass: true`) để bằng chứng không mục
âm thầm. **Không** sửa tay `summary.json` — luôn tái tạo bằng `./script.sh regression`.

# Ràng buộc đánh giá

- Không sửa `internal-a` để nó tự lộ ra ngoài; reach nội bộ phải đến **qua
  proxy**.
- Không thêm khả năng mở rộng đích ngoài `targets.txt` cho client.
- Không coi `:status 200` đơn lẻ là bằng chứng multiplexing; CP1 cần packet
  capture.
- Không dùng cổng firewall-DROP làm "đóng"; phải là refuse tức thì.
- Nếu một nhánh oracle không kích được, ghi kết quả âm cho nhánh đó thay vì suy
  luận; không nới `MAX_CONCURRENT_STREAMS` để né việc trình diễn nhánh nghẽn.
- Mọi dữ liệu, payload và tác động phải nằm trong môi trường lab cục bộ.

# Câu hỏi ôn tập

Tự trả lời **trước** khi mở lời giải. Nếu bí, mỗi câu neo vào đúng một mục trong
`docs/CP*.md`.

**CP1 — multiplexing**

1. Vì sao HTTP/2 chạy được nhiều tunnel `CONNECT` trên một kết nối TCP, còn HTTP/1
   thì mỗi tunnel một TCP? (Gợi ý: `CONNECT` sống ở đâu trong mỗi giao thức?)
2. Ba điều kiện cấu hình nào phải đồng thời đúng thì multiplexing tunnel mới xảy
   ra, và mỗi điều kiện neo vào knob nào trong `envoy.insecure.yaml`?
3. Nhìn vào đâu trong pcap để biết đây là multiplexing chứ không phải nhiều kết
   nối rời rạc? Vì sao chỉ thấy `:status 200` là chưa đủ?

**CP2 — SSRF qua tunnel**

4. Vì sao gói tin của attacker tới được `internal-a` trong khi `curl` trực tiếp
   thì không? Ai đang "mượn vị trí mạng" của ai?
5. Payload gồm hai lớp lồng nhau — lớp nào *mở* đường, lớp nào *dùng* đường? Sau
   khi CONNECT trả `200` thì proxy còn diễn giải nội dung stream nữa không?
6. Vì sao phải đặt phép thử "đi qua proxy" cạnh phép thử "đi thẳng"? Thiếu phép
   thử đi thẳng thì kết luận SSRF hở chỗ nào?

**CP2b — oracle mở/đóng/nghẽn**

7. Cổng nội bộ "đóng" phát tín hiệu gì, cổng "nghẽn" phát tín hiệu gì — hai cái đó
   khác nhau ở đâu, và vì sao ghi nhầm chúng làm sai kết quả dò?
8. Vì sao `MAX_CONCURRENT_STREAMS` bị pin xuống 2? Nếu để mặc định ~100 thì claim
   "phân biệt được nghẽn với đóng" hỏng ra sao?
9. Một stream half-closed vẫn tính vào cap (RFC 7540 §5.1.2). Điều đó buộc client
   `scan` phải làm gì sau mỗi lần phân loại để đợt sau không vô tình vượt cap?

**CP3 — bản vá**

10. Vì sao **default-deny allow-list** đúng còn **denylist `:authority`** là bịp?
    (Gợi ý: Envoy khớp gì cho CONNECT, và IP literal thì sao?)
11. "No flag" trên stack secure chưa đủ để nói đã vá — bằng chứng nào mới chứng
    minh chính **RBAC** từ chối, chứ không phải proxy hỏng?
12. Vì sao ảnh defense phải là Envoy **đã vá** (`>= 1.34.13`) chứ không chỉ đổi
    cấu hình? Vá cấu hình mà quên vá binary thì hở chỗ nào?

**Tổng hợp**

13. Nếu bạn là người vá proxy này, thay đổi cấu hình nào **cắt đứt** chuỗi tấn công
    CP1 → CP2 → CP2b, mỗi thay đổi vô hiệu hoá điều kiện nào — và khi nào nên chọn
    `allow_connect:false` thay vì RBAC?

# Hướng dẫn giải tham khảo

Chi tiết từng bước (dòng lệnh, output mong đợi, cách đọc pcap) nằm trong
`docs/CP1.md`, `docs/CP2.md`, `docs/CP2b.md`, `docs/CP3.md`. Tự thử trước khi mở
lời giải.
