# Glossary — Web Hacking Lab Suite

Consolidated glossary for all labs. Terms are grouped per lab; a few concepts
(evidence maturity M0–M3, regression gate, oracle, XS-Leak) recur across labs and
carry their fullest definition inside the lab that introduces them.

> Scope note: lab05 and lab10 are maintained separately and not covered here.

---

## Common concepts (recur across labs)

- **Evidence maturity (M0–M3)** — four "evidence maturity" levels for a lab:
  - **M0 — design:** mechanism + topology described on paper (plan, upstream-diff docs).
  - **M1 — mechanism observed:** the primitive is seen running by hand (e.g. CP1).
  - **M2 — insecure/secure differential:** the same exploit is run against the
    vulnerable and the patched build and behaves differently.
  - **M3 — automated regression + pinned environment:** one command re-runs M2
    automatically, records committed evidence, tied to pinned inputs
    (`@sha256`, lockfiles).
- **Regression gate** — one-command re-run of the M2 differential that writes
  `evidence/regression/summary.json` (e.g. `./script.sh regress|regression`).
- **Oracle** — an observable signal that reveals hidden state.
- **Blind oracle** — a channel that returns only a limited signal (a boolean,
  a status code), never the protected body/header.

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

_(No dedicated glossary terms yet; see `lab/lab03-redirect-loop/guide.md` and `docs/`.)_

---

## Lab 04 — Unicode Normalization

### Unicode code point

A numeric value assigned to a Unicode character, commonly written as `U+XXXX`. For example, `U+0041` is Latin capital letter `A`.

Lab example: in `café`, the final composed character is code point `U+00E9`; in `café`, the accent is a separate code point `U+0301`.

### Grapheme

A user-perceived character. One grapheme can contain multiple code points, such as `e` plus a combining acute accent.

Lab example: the final visible character in both `café` and `café` looks like one grapheme, even though the second form uses `e` (`U+0065`) plus combining acute accent (`U+0301`).

### UTF-8

A byte encoding for Unicode. ASCII characters use one byte, while many other characters use multiple bytes.

Lab example: composed `é` uses UTF-8 bytes `0xC3 0xA9`, while the combining acute accent in `café` uses bytes `0xCC 0x81`.

### NFC

Normalization Form Canonical Composition. NFC composes canonical equivalents where possible, such as `e` plus a combining acute accent becoming `é`.

Lab example: raw decomposed `café` (`U+0063 U+0061 U+0066 U+0065 U+0301`) becomes canonical composed `café` (`U+0063 U+0061 U+0066 U+00E9`).

### NFD

Normalization Form Canonical Decomposition. NFD decomposes canonical equivalents, such as `é` becoming `e` plus a combining acute accent.

Lab example: raw composed `café` (`U+0063 U+0061 U+0066 U+00E9`) becomes decomposed `café` (`U+0063 U+0061 U+0066 U+0065 U+0301`).

### NFKC

Normalization Form Compatibility Composition. NFKC can fold compatibility characters into more ordinary forms, such as fullwidth Latin letters becoming ASCII-like letters.

Lab example: raw fullwidth `ａｄｍｉｎ` can become canonical `admin`, and raw Kelvin sign `K` can become canonical `K`.

### NFKD

Normalization Form Compatibility Decomposition. NFKD performs compatibility decomposition and leaves decomposed sequences.

Lab example: raw Kelvin sign `K` has compatibility meaning as `K`, so NFKD exposes the ordinary `K` representation before any later composition step.

### Canonicalization

The process of converting input into one selected representation before comparison, lookup, authorization, or storage.

Lab example: in CP1, the raw usernames `café` and `café` are different raw strings, but after normalization they can share the same canonical account key.

### Homoglyph

A character that visually resembles another character. Homoglyphs can mislead humans even when software sees different code points.

Lab example: Latin `a` (`U+0061`) and Cyrillic `а` (`U+0430`) can look similar in a username even though they are different code points.

### Confusable

A Unicode security term for characters or strings that can be mistaken for each other. Confusables are related to visual spoofing and are not fully solved by normalization.

Lab example: `pаypal` with Cyrillic `а` can be confused with `paypal`, so secure mode treats this as sensitive account-ID input.

### URL decoding

The process of converting percent-encoded URL bytes, such as `%2F`, into characters. Security-sensitive URL decoding should be explicit, performed once, and validated before routing or authorization.

Lab example: CP2 uses `%EF%BC%8F`, which URL-decodes to the fullwidth slash `／`; later compatibility normalization can change routing meaning if policy checked only the raw path.

### Mixed script

A string that combines scripts such as Latin, Greek, and Cyrillic. Mixed scripts can be legitimate in display text, but sensitive account IDs often need tighter policy.

Lab example: `pаypal` mixes Latin letters with Cyrillic `а`, so it is more sensitive than a single-script learner name.

### Canonical key

The normalized value used for identity lookup or uniqueness checks. In this lab, secure mode stores account identities by a canonical key instead of a raw username.

Lab example: both raw forms `café` (`U+0063 U+0061 U+0066 U+00E9`) and `café` (`U+0063 U+0061 U+0066 U+0065 U+0301`) can map to the canonical key `café`.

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

- **XS-Leak**: A cross-site information leak. The attacker cannot directly read
  a cross-origin response but tries to infer state through browser side effects.
- **Redirect topology**: The redirect destination graph. In this lab,
  `auth.victim.test/login` redirects to different hostnames for fake roles.
- **Control plane**: The training UI at `auth.victim.test/lab` where a toy
  account login creates the `paper_role` cookie.
- **Data plane**: The attacker-origin PoC at `attacker.test`, which must not
  read victim data directly.
- **Holder connection**: A long-running request to `sleepN.attacker.test/360`
  used to occupy browser connection capacity.
- **Blocker**: The fixed `sleep1234.attacker.test/360` route used in the
  upstream-style choreography.
- **Comparator**: The immediate `ajjjjjjj.attacker.test/ajjjjjjj` route timed by
  the PoC.
- **Clock host**: `00000000000000000000.attacker.test/ssleep/500`, which waits 500 ms before
  responding. It is part of the frozen upstream-style choreography, not a tuned
  mitigation bypass.
- **Fixed threshold**: The preserved `result > 500` classifier.
- **Fixture success**: Docker services start, DNS works, and the GUI is
  reachable.
- **Oracle success**: The fixed PoC reproduces the predeclared browser behavior.
  Fixture success does not imply oracle success.
- **Forbidden signal**: Any body, header, cookie, DOM, server log, DNS log,
  debug endpoint, role input, or tuned threshold used as an attacker oracle.
- **Selkies**: The web GUI mechanism bundled in the pinned LinuxServer Chromium
  image. This lab does not use a custom noVNC/VNC browser stack.

---

## Lab 09 — HTTP/2 CONNECT

- **CONNECT** — an HTTP method asking a proxy to open a raw TCP tunnel to a
  destination host:port. In HTTP/1 it monopolises the whole connection; in
  HTTP/2 it runs inside a single stream, so one connection carries many tunnels.
- **h2c** — HTTP/2 over cleartext (no TLS). This lab speaks h2c with
  prior-knowledge (the client sends the HTTP/2 preface directly).
- **Stream / stream id** — an independent request/response inside one HTTP/2
  connection. Client-initiated streams use odd, increasing ids (1, 3, 5, …).
- **Multiplexing** — many concurrent streams over one TCP connection. It is what
  lets one CONNECT connection host many simultaneous tunnels (CP1).
- **MAX_CONCURRENT_STREAMS** — a `SETTINGS` value advertising how many streams
  may be open at once. Exceeding it is a protocol violation (here Envoy tears the
  connection down).
- **RST_STREAM** — a frame that abruptly ends a single stream with an error code
  (e.g. `REFUSED_STREAM`, `CONNECT_ERROR`, `NO_ERROR`).
- **REFUSED_STREAM** — an error code meaning the server refused the stream before
  processing — a "back off and retry" signal, not "closed".
- **Dynamic forward proxy** — an Envoy feature that resolves and connects to a
  destination taken from the request at runtime, instead of a preconfigured
  upstream. Without an allowlist this is what makes arbitrary CONNECT targets
  reachable.
- **Forward proxy vs reverse proxy** — a forward proxy makes outbound requests on
  a client's behalf (the risk here); a reverse proxy fronts known backends.
- **RFC1918 / private ranges** — `10/8`, `172.16/12`, `192.168/16`: internal
  address space a forward proxy should normally refuse to tunnel to.
- **Oracle** — an observable signal (here per-stream `:status` / reset behaviour)
  that reveals hidden state, e.g. whether an internal port is open.
- **SSRF (Server-Side Request Forgery)** — making a server issue requests on the
  attacker's behalf to reach places the attacker cannot. Here the forward proxy
  is the confused deputy: it sits on both `edge` and `internal`, so a CONNECT
  through it reaches the isolated internal network (CP2).
- **Pseudo-header** — HTTP/2 request/response metadata carried as `:`-prefixed
  fields inside a `HEADERS` frame: `:method`, `:authority`, `:status`. A CONNECT
  tunnel is opened by `:method = CONNECT` + `:authority = host:port`.
- **`:authority`** — the pseudo-header naming the CONNECT destination
  (`host:port`). With a dynamic forward proxy and no allowlist, whatever the
  client puts here is what the proxy resolves and dials — the core of CP2.
- **HTTP/2 preface / prior-knowledge** — the fixed byte string a client sends to
  start an HTTP/2 connection directly, without an HTTP/1 `Upgrade` handshake.
  This lab's client speaks h2c with prior knowledge (see **h2c**).
- **SETTINGS** — the first frame each side sends to advertise connection
  parameters (e.g. `MAX_CONCURRENT_STREAMS`). A correct scanner reads the
  server's SETTINGS before deciding how many streams to open.
- **HEADERS frame** — carries a stream's (pseudo-)headers; a `CONNECT` HEADERS
  opens the tunnel.
- **DATA frame** — carries stream payload bytes. After a CONNECT `:status 200`
  the stream is a transparent byte pipe, so the tunnelled HTTP/1.1 request is
  sent as DATA on that same stream (CP2).
- **Extended CONNECT (`allow_connect`)** — the Envoy switch that lets the HTTP/2
  codec accept `CONNECT`. Off by default; turning it on is vulnerability
  condition #2.
- **`connect_matcher`** — the Envoy route match that catches *any* CONNECT for
  *any* `:authority` (condition #3); with no allowlist it routes every tunnel to
  the dynamic forward proxy.
- **GOAWAY** — a connection-level frame telling the peer to stop opening new
  streams (graceful shutdown). Its **absence** in CP2b is the tell: Envoy tears
  the whole connection down instead of signalling per-stream.
- **ENHANCE_YOUR_CALM** — an HTTP/2 error code meaning "you are being too
  aggressive, back off" — a throttle signal, not "closed". The client maps it
  (and `REFUSED_STREAM`) to *throttled*.
- **Circuit breaker** — Envoy's upstream-limit path; it returns `:status 503`,
  the same shape as a refused (closed) port. That overlap is why the CP2b
  throttle branch is identified by **connection teardown**, not by `503`.
- **Half-closed stream** — a stream that has sent its end but still counts
  against `MAX_CONCURRENT_STREAMS` (RFC 7540 §5.1.2). The client therefore
  `RST_STREAM(CANCEL)`s each classified stream to free the slot deterministically.
- **Controlled capability** — a deliberate scope limit on the lab tool: it only
  accepts destinations listed in `targets.txt`, with no CIDR/range expansion, so
  it never becomes a general-purpose scanner.
- **RBAC (Role-Based Access Control filter)** — the Envoy HTTP filter used in the
  CP3 defense. With `action: ALLOW` and empty `policies`, nothing is permitted →
  every CONNECT is denied (default-deny). It runs before the dynamic forward proxy
  so the deny happens before any resolve/dial.
- **Default-deny / allow-list** — deny everything unless explicitly allowed. Chosen
  over a denylist because an empty allow set refuses every destination regardless
  of hostname-vs-IP or port, so it cannot be bypassed by an IP literal.
- **Denylist bypass (`:authority`)** — a denylist that blocks `internal-a` is
  evaded by sending the IP literal `172.28.244.20:80`; RBAC header matchers are
  string/regex (not CIDR), and Envoy matches the CONNECT **target host:port**, not
  the `:authority` header — a hostname-only matcher fails open. Hence default-deny.
- **access_log / RESPONSE_CODE_DETAILS** — Envoy per-request log. The
  `%RESPONSE_CODE_DETAILS%` field carries `rbac_access_denied_matched_policy[none]`
  on a policy denial — the *positive proof* the CP3 differential asserts on (vs the
  weak "no flag appeared").
- **Egress policy (RFC1918 control)** — the real-world way to block a proxy from
  reaching private ranges: a network firewall / Kubernetes NetworkPolicy or a
  resolver that refuses private answers. Envoy's DFP CONNECT path cannot enforce it
  at resolution time, so it is **out-of-band** — not something RBAC provides.
