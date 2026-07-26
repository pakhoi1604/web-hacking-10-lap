# Bảng thuật ngữ — Web Hacking Lab Suite

Bảng thuật ngữ hợp nhất cho toàn bộ các lab. Thuật ngữ được nhóm theo từng lab;
một số khái niệm (evidence maturity M0–M3, regression gate, oracle, XS-Leak) xuất
hiện lặp lại ở nhiều lab và được định nghĩa đầy đủ nhất bên trong lab giới thiệu chúng.

> Ghi chú phạm vi: lab05 và lab10 được duy trì riêng và không được đề cập ở đây.

---

## Khái niệm dùng chung (xuất hiện ở nhiều lab)

- **Evidence maturity (M0–M3)** — bốn mức "evidence maturity" của một lab:
  - **M0 — design:** cơ chế + topology được mô tả trên giấy (plan, tài liệu upstream-diff).
  - **M1 — mechanism observed:** primitive được quan sát chạy bằng tay (ví dụ CP1).
  - **M2 — insecure/secure differential:** cùng một exploit được chạy trên bản
    vulnerable và bản đã vá, và hành xử khác nhau.
  - **M3 — automated regression + pinned environment:** một lệnh chạy lại M2
    tự động, ghi lại evidence đã committed, gắn với input đã pin
    (`@sha256`, lockfiles).
- **Regression gate** — chạy lại differential M2 bằng một lệnh, ghi ra
  `evidence/regression/summary.json` (ví dụ `./script.sh regress|regression`).
- **Oracle** — một tín hiệu quan sát được, làm lộ trạng thái ẩn.
- **Blind oracle** — một kênh chỉ trả về tín hiệu hạn chế (một boolean,
  một status code), không bao giờ trả về body/header được bảo vệ.

---

## Lab 01 — Successful Errors

- **SSTI (Server-Side Template Injection)**: input người dùng bị đưa vào template và được engine thực thi (ở đây: Jinja2 qua `render_template_string`).
- **Blind SSTI**: kết quả render không trả về cho attacker (trang luôn báo "thành công"), buộc phải dùng kênh phụ (lỗi/thời gian) để trích dữ liệu.
- **Successful Errors**: kỹ thuật biến thông báo lỗi thành kênh exfil — ép engine "lỗi đúng cách" để nhét dữ liệu attacker vào chuỗi lỗi.
- **ValueError oracle**: `[].index(<data>)` không tìm thấy `<data>` trong list rỗng → `ValueError: <data> is not in list`, đẩy `<data>` vào message. `<data>` = nội dung file/env cần đọc.
- **Fingerprint polyglot**: `{{ 7/'0' }}` → `TypeError: unsupported operand type(s) for /: 'int' and 'str'` xác nhận backend Python/Jinja2 (khác Twig/PHP).
- **Filter bypass**: né blacklist trên `/safe-render` bằng hex-encode tên thuộc tính (`\x6fs` = `os`) và tách token nhạy cảm sang tham số `key` khác.
- **str(e) leak**: lỗ hổng gốc — nhét `str(exception)` vào HTTP response, phơi bày nội bộ.
- **M2 → M3**: M2 = có bản insecure/secure đối chứng; M3 = hồi quy tự động một lệnh + môi trường pin chứng minh "trước lỗi → sau vá".
- **Regression gate**: `./script.sh regress` — dựng cả hai target, so verdict rò rỉ với kỳ vọng, ghi `evidence/regression/summary.json`.

---

## Lab 02 — ORM Leak

- **ORM Leak**: rò rỉ dữ liệu qua API filter/search dựa trên ORM khi developer **không whitelist field** — attacker lọc theo trường nhạy cảm hoặc traverse quan hệ.
- **Over-permissive filtering**: endpoint nhận `filter_field` tuỳ ý (`author__password_hash`, `author__secrets__reset_token`) rồi truyền thẳng vào `QuerySet.filter(**kwargs)`.
- **Boolean oracle (blind extraction)**: suy ra bí mật từng ký tự bằng cách so sánh phản hồi có/không có bản ghi. `__startswith=<prefix>` trả non-empty ⇒ prefix đúng → nối ký tự tiếp.
- **Timing oracle**: biến thể side-channel — victim gọi `pg_sleep(0.5)` khi filter khớp; đo độ trễ để suy ra hit/miss ngay cả khi response bị che.
- **FK traversal (1-hop / 2-hop)**: `author__password_hash` (Story→User), `author__secrets__reset_token` (Story→User→UserSecret, `related_name="secrets"`).
- **Field allowlist (whitelist)**: phòng thủ — chỉ cho phép filter theo danh sách `ALLOWED_FILTER_FIELDS`; field ngoài danh sách → **403**.
- **Rate limiting**: giới hạn request/IP để làm chậm blind extraction (defense: 30 req/60s → 429).
- **M2 → M3**: M2 = có bản insecure/secure đối chứng; M3 = hồi quy tự động một lệnh + môi trường pin chứng minh "insecure rò rỉ → secure chặn".
- **Regression gate**: `./script.sh regress` — dựng cả hai target, so verdict rò rỉ với kỳ vọng, ghi `evidence/regression/summary.json`.

---

## Lab 03 — Redirect Loop

_(Chưa có thuật ngữ riêng; xem `lab/lab03-redirect-loop/guide.md` và `docs/`.)_

---

## Lab 04 — Unicode Normalization

### Unicode code point

Một giá trị số gán cho một ký tự Unicode, thường viết dưới dạng `U+XXXX`. Ví dụ, `U+0041` là chữ Latin hoa `A`.

Lab example: trong `café`, ký tự composed cuối cùng là code point `U+00E9`; trong `café`, dấu accent là một code point riêng `U+0301`.

### Grapheme

Một ký tự theo cảm nhận của người dùng. Một grapheme có thể chứa nhiều code point, chẳng hạn `e` cộng với một combining acute accent.

Lab example: ký tự nhìn thấy cuối cùng trong cả `café` và `café` trông như một grapheme, dù dạng thứ hai dùng `e` (`U+0065`) cộng với combining acute accent (`U+0301`).

### UTF-8

Một cách mã hóa byte cho Unicode. Ký tự ASCII dùng một byte, trong khi nhiều ký tự khác dùng nhiều byte.

Lab example: composed `é` dùng các byte UTF-8 `0xC3 0xA9`, trong khi combining acute accent trong `café` dùng các byte `0xCC 0x81`.

### NFC

Normalization Form Canonical Composition. NFC compose các canonical equivalent khi có thể, chẳng hạn `e` cộng combining acute accent thành `é`.

Lab example: dạng decomposed thô `café` (`U+0063 U+0061 U+0066 U+0065 U+0301`) trở thành dạng composed canonical `café` (`U+0063 U+0061 U+0066 U+00E9`).

### NFD

Normalization Form Canonical Decomposition. NFD decompose các canonical equivalent, chẳng hạn `é` thành `e` cộng một combining acute accent.

Lab example: dạng composed thô `café` (`U+0063 U+0061 U+0066 U+00E9`) trở thành decomposed `café` (`U+0063 U+0061 U+0066 U+0065 U+0301`).

### NFKC

Normalization Form Compatibility Composition. NFKC có thể fold các ký tự compatibility về dạng thông thường hơn, chẳng hạn chữ Latin fullwidth thành các chữ giống ASCII.

Lab example: dạng fullwidth thô `ａｄｍｉｎ` có thể trở thành dạng canonical `admin`, và ký hiệu Kelvin `K` có thể trở thành dạng canonical `K`.

### NFKD

Normalization Form Compatibility Decomposition. NFKD thực hiện compatibility decomposition và để lại các chuỗi đã decomposed.

Lab example: ký hiệu Kelvin `K` thô có nghĩa compatibility là `K`, nên NFKD phơi bày dạng `K` thông thường trước bất kỳ bước composition sau đó.

### Canonicalization

Quá trình chuyển input về một biểu diễn được chọn duy nhất trước khi so sánh, tra cứu, phân quyền, hoặc lưu trữ.

Lab example: trong CP1, các username thô `café` và `café` là những chuỗi thô khác nhau, nhưng sau normalization chúng có thể chia sẻ cùng một canonical account key.

### Homoglyph

Một ký tự trông giống về mặt thị giác với một ký tự khác. Homoglyph có thể đánh lừa con người ngay cả khi phần mềm thấy các code point khác nhau.

Lab example: Latin `a` (`U+0061`) và Cyrillic `а` (`U+0430`) có thể trông giống nhau trong một username dù chúng là các code point khác nhau.

### Confusable

Một thuật ngữ bảo mật của Unicode chỉ những ký tự hoặc chuỗi có thể bị nhầm lẫn với nhau. Confusable liên quan đến visual spoofing và không được giải quyết hoàn toàn bằng normalization.

Lab example: `pаypal` với Cyrillic `а` có thể bị nhầm với `paypal`, nên secure mode coi đây là input account-ID nhạy cảm.

### URL decoding

Quá trình chuyển các byte URL percent-encoded, chẳng hạn `%2F`, thành ký tự. URL decoding nhạy cảm về bảo mật nên được thực hiện tường minh, đúng một lần, và được validate trước khi routing hoặc phân quyền.

Lab example: CP2 dùng `%EF%BC%8F`, URL-decode ra fullwidth slash `／`; compatibility normalization sau đó có thể thay đổi ý nghĩa routing nếu policy chỉ kiểm tra path thô.

### Mixed script

Một chuỗi kết hợp nhiều script như Latin, Greek, và Cyrillic. Mixed script có thể hợp lệ trong text hiển thị, nhưng các account ID nhạy cảm thường cần policy chặt chẽ hơn.

Lab example: `pаypal` trộn chữ Latin với Cyrillic `а`, nên nó nhạy cảm hơn một tên learner đơn-script.

### Canonical key

Giá trị đã normalize dùng cho việc tra cứu định danh hoặc kiểm tra tính duy nhất. Trong lab này, secure mode lưu account identity theo một canonical key thay vì username thô.

Lab example: cả hai dạng thô `café` (`U+0063 U+0061 U+0066 U+00E9`) và `café` (`U+0063 U+0061 U+0066 U+0065 U+0301`) có thể ánh xạ tới canonical key `café`.

---

## Lab 06 — ETag Length Leak

### ETag (Entity Tag)
Validator cho một biểu diễn của tài nguyên. Lab dùng **weak ETag mặc định của Express**: `W/"<size_hex>-<hash>"`. `size_hex` = độ dài body ở hệ 16; nó đổi độ dài khi body vượt ranh giới hex (`0xfff → 0x1000`) → kênh phụ.

### Weak validator
ETag bắt đầu bằng `W/`, nghĩa là "đủ tương đương để dùng cache", không cần trùng từng byte.

### If-None-Match
Header request có điều kiện: browser gửi lại ETag đã cache để hỏi server tài nguyên có đổi không. **Độ dài của header này** chính là thứ bị rò.

### 304 Not Modified
Server trả về khi ETag khớp và request còn dưới giới hạn — bảo browser dùng lại body đã cache.

### 431 Request Header Fields Too Large
Server từ chối vì header request quá lớn. Node mặc định giới hạn ~16 KiB. Chênh 1 byte của `If-None-Match` (do body vượt `0x1000`) là thứ đẩy request qua giới hạn → 431.

### Cache-Control
Điều khiển cache. Victim **không set** header này → browser heuristic-cache và revalidate (gửi `If-None-Match`).

### SameSite (Lax) + ngoại lệ Lax-POST-2 phút
Cookie session không set `sameSite` → mặc định **Lax**: gửi kèm điều hướng top-level GET cross-site. Ngoại lệ "Lax-allowing-unsafe": cross-site **POST** top-level vẫn được gửi cookie nếu cookie mới tạo < 2 phút — điều kiện để CSRF `POST /new` chạy được từ site khác.

### Cross-site vs cross-origin
- **Origin** = scheme://host:port.
- **Site** = scheme + registrable domain (eTLD+1); port/subdomain không tính.
- `attacker.test` và `web.victim.test` khác site → **cross-site thật** → SameSite có hiệu lực. (Bản lab cũ `localhost:5006` vs `:5106` chỉ khác origin, cùng site → sai mô hình đe dọa.)

### CSRF (Cross-Site Request Forgery)
Ép browser nạn nhân gửi request thay đổi trạng thái tới victim. Ở đây: `POST /new` tạo note đệm trong session bot để nhồi kích thước response.

### XS-Leak (Cross-Site Leak)
Rò thông tin xuyên site qua hiệu ứng phụ browser mà **không đọc** response được bảo vệ. Ở đây: suy ra 431/200 qua `history.length`.

### history.length
Số entry trong lịch sử của một window. **Đọc được cross-origin.** Điều hướng thất bại (431) không tạo entry → `diff===2`; thành công → `diff===3`. Chromium cap 50.

### Blind oracle
Kênh chỉ trả tín hiệu hạn chế (431 hay không), không trả body/header.

### Padding — hai chiều
- **Response padding** (CSRF `POST /new`): nhồi note đệm để đẩy body search tới sát `0x1000`.
- **Request padding** (`pad` query, server bỏ qua): phình URL/request tới sát giới hạn header.

### Admin bot
Puppeteer giữ flag trong `browserContext` cô lập, ghé URL do người dùng nộp, rate-limit 3/phút. Bí mật chỉ tồn tại trong session bot.

### Evidence maturity (M0–M3)
Bốn mức "độ chín của bằng chứng" cho một lab:
- **M0 — thiết kế:** mô tả cơ chế + topology trên giấy (plan, `docs/upstream-diff.md`).
- **M1 — quan sát cơ chế:** tự tay thấy primitive chạy (CP1: ETag/`If-None-Match` trong DevTools).
- **M2 — đối chứng insecure/secure:** chạy cùng exploit lên bản lỗ hổng và bản vá, thấy khác nhau (CP2 rò flag ↔ CP3 rò 0).
- **M3 — hồi quy tự động + môi trường pin:** một lệnh chạy lại M2 tự động, ghi bằng chứng committed, gắn với input đã pin (`@sha256`, lockfile).

lab06 đạt **M3**: `./script.sh regression` → `evidence/regression/summary.json` (guard bởi `tests/evidence-contract.test.js`); môi trường pin trong `reproducibility.md`.

---

## Lab 07 — Next.js Cache Chain

### Data request

`__nextDataReq=1` yêu cầu Pages Router trả JSON `pageProps`. Bản thân hành vi
này chưa phải bằng chứng CVE hay DoS.

### Classification gap

`x-now-route-matches` có thể khiến SSR request bị phân loại cacheable và phát
`Cache-Control: s-maxage=1, stale-while-revalidate`. Đây chỉ là Gate 2.

### Native replay

Poison request ghi key `K`, sau đó normal request không có trigger đọc cùng
`K` và nhận marker/render ID của poison. Đây là Gate 3 và là điều kiện duy nhất
để kết luận DoS trong lab.

### Evidence âm

Nếu normal request tạo render ID mới hoặc cache lookup key là `null`, fixture
không tái hiện replay. Không thêm proxy cache để thay đổi kết luận này.

---

## Lab 08 — XS-Leak via Redirect Host

- **XS-Leak**: Một cross-site information leak. Attacker không đọc trực tiếp được
  cross-origin response nhưng cố suy ra trạng thái qua side effect của browser.
- **Redirect topology**: Đồ thị các đích redirect. Trong lab này,
  `auth.victim.test/login` redirect tới các hostname khác nhau cho các role giả.
- **Control plane**: Giao diện huấn luyện tại `auth.victim.test/lab`, nơi việc
  login một tài khoản đồ chơi tạo ra cookie `paper_role`.
- **Data plane**: PoC ở phía attacker-origin tại `attacker.test`, không được
  đọc dữ liệu victim trực tiếp.
- **Holder connection**: Một request chạy dài tới `sleepN.attacker.test/360`
  dùng để chiếm giữ dung lượng connection của browser.
- **Blocker**: Route cố định `sleep1234.attacker.test/360` dùng trong
  choreography kiểu upstream.
- **Comparator**: Route tức thời `ajjjjjjj.attacker.test/ajjjjjjj` được PoC
  đo thời gian.
- **Clock host**: `00000000000000000000.attacker.test/ssleep/500`, chờ 500 ms trước khi
  phản hồi. Nó là một phần của choreography kiểu upstream đã đóng băng, không phải
  một tinh chỉnh để bypass mitigation.
- **Fixed threshold**: Bộ phân loại `result > 500` được giữ nguyên.
- **Fixture success**: Các dịch vụ Docker khởi động, DNS hoạt động, và GUI
  truy cập được.
- **Oracle success**: PoC cố định tái hiện đúng hành vi browser đã khai báo trước.
  Fixture success không hàm ý oracle success.
- **Forbidden signal**: Bất kỳ body, header, cookie, DOM, server log, DNS log,
  debug endpoint, role input, hay threshold tinh chỉnh nào bị dùng làm oracle của attacker.
- **Selkies**: Cơ chế web GUI đóng gói kèm trong image LinuxServer Chromium đã pin.
  Lab này không dùng một stack browser noVNC/VNC tùy chỉnh.

---

## Lab 09 — HTTP/2 CONNECT

- **CONNECT** — một HTTP method yêu cầu proxy mở một raw TCP tunnel tới một
  destination host:port. Trong HTTP/1 nó độc chiếm toàn bộ connection; trong
  HTTP/2 nó chạy bên trong một stream duy nhất, nên một connection mang nhiều tunnel.
- **h2c** — HTTP/2 over cleartext (không TLS). Lab này nói h2c theo kiểu
  prior-knowledge (client gửi HTTP/2 preface trực tiếp).
- **Stream / stream id** — một cặp request/response độc lập bên trong một HTTP/2
  connection. Các stream do client khởi tạo dùng id lẻ, tăng dần (1, 3, 5, …).
- **Multiplexing** — nhiều stream đồng thời trên một TCP connection. Đây là thứ
  cho phép một CONNECT connection chứa nhiều tunnel đồng thời (CP1).
- **MAX_CONCURRENT_STREAMS** — một giá trị `SETTINGS` quảng bá số stream tối đa
  có thể mở cùng lúc. Vượt quá là vi phạm protocol (ở đây Envoy phá bỏ
  connection).
- **RST_STREAM** — một frame kết thúc đột ngột một stream đơn lẻ với một error code
  (ví dụ `REFUSED_STREAM`, `CONNECT_ERROR`, `NO_ERROR`).
- **REFUSED_STREAM** — một error code nghĩa là server từ chối stream trước khi
  xử lý — tín hiệu "lùi lại và thử lại", không phải "đã đóng".
- **Dynamic forward proxy** — một tính năng Envoy resolve và kết nối tới một
  destination lấy từ request tại runtime, thay vì một upstream cấu hình sẵn.
  Khi không có allowlist, đây là thứ khiến các CONNECT target tùy ý trở nên
  truy cập được.
- **Forward proxy vs reverse proxy** — một forward proxy thực hiện các request đi ra
  thay mặt cho client (rủi ro ở đây); một reverse proxy đứng trước các backend đã biết.
- **RFC1918 / private ranges** — `10/8`, `172.16/12`, `192.168/16`: không gian
  địa chỉ nội bộ mà một forward proxy thường nên từ chối tunnel tới.
- **Oracle** — một tín hiệu quan sát được (ở đây là hành vi `:status` / reset theo
  từng stream) làm lộ trạng thái ẩn, ví dụ một cổng nội bộ có mở hay không.
- **SSRF (Server-Side Request Forgery)** — khiến một server phát các request thay mặt
  cho attacker để đến những nơi attacker không thể. Ở đây forward proxy
  là confused deputy: nó nằm trên cả `edge` và `internal`, nên một CONNECT
  qua nó đến được mạng internal cô lập (CP2).
- **Pseudo-header** — metadata request/response HTTP/2 mang dưới dạng các trường
  có tiền tố `:` bên trong một `HEADERS` frame: `:method`, `:authority`, `:status`.
  Một CONNECT tunnel được mở bằng `:method = CONNECT` + `:authority = host:port`.
- **`:authority`** — pseudo-header đặt tên destination của CONNECT
  (`host:port`). Với một dynamic forward proxy và không có allowlist, bất cứ thứ gì
  client đặt vào đây là thứ proxy resolve và dial — cốt lõi của CP2.
- **HTTP/2 preface / prior-knowledge** — chuỗi byte cố định mà client gửi để
  bắt đầu một HTTP/2 connection trực tiếp, không cần handshake `Upgrade` của HTTP/1.
  Client của lab này nói h2c theo prior knowledge (xem **h2c**).
- **SETTINGS** — frame đầu tiên mỗi bên gửi để quảng bá các tham số connection
  (ví dụ `MAX_CONCURRENT_STREAMS`). Một scanner đúng đắn đọc SETTINGS của
  server trước khi quyết định mở bao nhiêu stream.
- **HEADERS frame** — mang các (pseudo-)header của một stream; một `CONNECT` HEADERS
  mở tunnel.
- **DATA frame** — mang các byte payload của stream. Sau một CONNECT `:status 200`
  stream là một byte pipe trong suốt, nên request HTTP/1.1 được tunnel
  được gửi dưới dạng DATA trên chính stream đó (CP2).
- **Extended CONNECT (`allow_connect`)** — công tắc Envoy cho phép codec HTTP/2
  chấp nhận `CONNECT`. Mặc định tắt; bật nó lên là vulnerability
  condition #2.
- **`connect_matcher`** — route match của Envoy bắt *bất kỳ* CONNECT nào cho
  *bất kỳ* `:authority` nào (condition #3); khi không có allowlist nó route mọi tunnel tới
  dynamic forward proxy.
- **GOAWAY** — một frame ở cấp connection báo peer ngừng mở
  stream mới (graceful shutdown). Sự **vắng mặt** của nó trong CP2b là dấu hiệu: Envoy phá bỏ
  toàn bộ connection thay vì báo hiệu theo từng stream.
- **ENHANCE_YOUR_CALM** — một HTTP/2 error code nghĩa là "bạn đang quá
  hung hăng, lùi lại" — một tín hiệu throttle, không phải "đã đóng". Client ánh xạ nó
  (và `REFUSED_STREAM`) thành *throttled*.
- **Circuit breaker** — đường giới hạn upstream của Envoy; nó trả về `:status 503`,
  cùng dạng với một cổng bị từ chối (đã đóng). Sự trùng lặp đó là lý do nhánh
  throttle CP2b được nhận diện bằng **connection teardown**, không phải bằng `503`.
- **Half-closed stream** — một stream đã gửi phần kết thúc của nó nhưng vẫn tính
  vào `MAX_CONCURRENT_STREAMS` (RFC 7540 §5.1.2). Do đó client
  `RST_STREAM(CANCEL)` mỗi stream đã phân loại để giải phóng slot một cách xác định.
- **Controlled capability** — một giới hạn phạm vi có chủ đích trên công cụ của lab: nó chỉ
  chấp nhận các destination liệt kê trong `targets.txt`, không mở rộng CIDR/range, nên
  nó không bao giờ trở thành một scanner đa dụng.
- **RBAC (Role-Based Access Control filter)** — HTTP filter của Envoy dùng trong
  defense CP3. Với `action: ALLOW` và `policies` rỗng, không gì được phép →
  mọi CONNECT bị từ chối (default-deny). Nó chạy trước dynamic forward proxy
  nên việc deny xảy ra trước bất kỳ resolve/dial nào.
- **Default-deny / allow-list** — từ chối mọi thứ trừ khi được cho phép tường minh. Được chọn
  thay vì denylist vì một tập allow rỗng từ chối mọi destination bất kể
  hostname-hay-IP hay port, nên nó không thể bị bypass bằng một IP literal.
- **Denylist bypass (`:authority`)** — một denylist chặn `internal-a` bị
  né bằng cách gửi IP literal `172.28.244.20:80`; các header matcher của RBAC là
  string/regex (không phải CIDR), và Envoy khớp trên **target host:port** của CONNECT, không phải
  header `:authority` — một matcher chỉ dựa trên hostname fail open. Do đó default-deny.
- **access_log / RESPONSE_CODE_DETAILS** — log theo từng request của Envoy. Trường
  `%RESPONSE_CODE_DETAILS%` mang `rbac_access_denied_matched_policy[none]`
  khi có một policy denial — *bằng chứng khẳng định* mà differential CP3 assert lên (thay vì
  cái yếu "không có flag nào xuất hiện").
- **Egress policy (RFC1918 control)** — cách trong thực tế để chặn một proxy
  đến các private range: một network firewall / Kubernetes NetworkPolicy hoặc một
  resolver từ chối các câu trả lời private. Đường CONNECT DFP của Envoy không thể thực thi nó
  tại thời điểm resolution, nên nó là **out-of-band** — không phải thứ RBAC cung cấp.
