# CP5 - Phân tích lỗ hổng và cách vá

## 1. Mục tiêu Kỹ thuật

Sau CP3, CP4 và CP5, ta đã chứng minh chuỗi tấn công hoàn chỉnh:

```text
open redirect/server-side fetch -> redirect loop -> IMDS leak -> credential leak -> MinIO access
```

CP6 tập trung vào phân tích nguyên nhân gốc rễ và cách vá để ứng dụng MangaSync không còn làm lộ dữ liệu nội bộ qua redirect chain.

Trong môi trường lab này, các container đã được cô lập với Internet. Vì vậy, biện pháp vá không dựa vào chặn Internet bên ngoài, mà phải xử lý đúng ở tầng ứng dụng và mạng nội bộ Docker.

---

## 2. Nguyên nhân Gốc rễ

### 2.1. Chỉ kiểm tra URL ban đầu

Ở chế độ insecure, ứng dụng chỉ kiểm tra URL đầu tiên trong `return_url`.

Ví dụ payload ban đầu trỏ tới host được phép:

```text
http://redirect-server:5000/redir?to=...
```

Do `redirect-server` là host hợp lệ trong lab, request được cho phép. Tuy nhiên, sau vài bước redirect, URL cuối có thể trở thành:

```text
http://169.254.169.254/latest/meta-data/iam/security-credentials/
```

Nếu ứng dụng không kiểm tra lại từng hop, WAF blacklist ở bước đầu sẽ bị vượt qua.

### 2.2. Cho phép follow redirect quá rộng

Redirect không chỉ là điều hướng trình duyệt. Trong case này, server tự fetch URL và tự follow redirect, nên mỗi `Location` header trở thành một URL mới do server truy cập.

Vì vậy, mọi redirect hop đều phải được coi như input không tin cậy.

### 2.3. Diagnostic report làm lộ dữ liệu nhạy cảm

Khi gặp redirect status không có trong transition table, ví dụ `305`, ứng dụng rơi vào diagnostic state:

```text
undefined redirect transition
```

Lỗi nghiêm trọng là ứng dụng vẫn tiếp tục follow redirect, sau đó trả về toàn bộ `chain`, bao gồm:

* URL nội bộ
* response header
* response body từ IMDS
* credential giả lập

Diagnostic log vốn phục vụ debug đã trở thành kênh exfiltration.

---

## 3. Cách vá ở Tầng Ứng dụng

### 3.1. Vá cơ bản nhất: bổ sung hoặc xử lý đầy đủ mã redirect

Bản vá tối thiểu cho lỗi trong lab là không để ứng dụng rơi vào trạng thái:

```text
undefined redirect transition
```

Payload khai thác dùng redirect chain đi qua status `305`. Nếu transition table chỉ có `301`, `302`, `303`, `304`, thì `305` trở thành trạng thái không xác định và kích hoạt diagnostic report.

Cách vá cơ bản là bổ sung handling cho mã `305`, hoặc thiết kế một nhánh xử lý mặc định cho các mã redirect chưa định nghĩa.

Ví dụ bổ sung `305` vào transition table:

```js
const REDIRECT_CODE = {
  301: {
    name: 'moved permanently',
    handling: 'preserve-chain',
  },
  302: {
    name: 'found',
    handling: 'preserve-chain',
  },
  303: {
    name: 'see other',
    handling: 'switch-to-get',
  },
  304: {
    name: 'cache validation compatibility',
    handling: 'preserve-chain',
  },
  305: {
    name: 'use proxy',
    handling: 'preserve-chain',
  },
};
```

Một cách tương tự, và thường an toàn hơn, là chỉ cho phép một danh sách redirect status hợp lệ. Nếu gặp status lạ, ứng dụng dừng ngay và trả lỗi chung, không bật diagnostic chain:

```js
const ALLOWED_REDIRECT_CODES = new Set([301, 302, 303, 307, 308]);

if (!ALLOWED_REDIRECT_CODES.has(response.statusCode)) {
  const err = new Error('upstream manifest is invalid');
  err.status = 502;
  throw err;
}
```

> [!WARNING]
> Cách này vá được triệu chứng trực tiếp của payload trong lab: status `305` không còn làm lộ diagnostic chain. Tuy nhiên, nếu ứng dụng vẫn follow redirect tới `169.254.169.254`, SSRF vẫn còn tồn tại ở dạng blind SSRF. Vì vậy đây là bước vá cơ bản, không phải bản vá hoàn chỉnh.

### 3.2. Validate URL ở mọi redirect hop nếu muốn cho ứng dụng follow redirect 

Không chỉ kiểm tra URL ban đầu. Sau mỗi response `30x`, ứng dụng phải lấy `Location`, resolve thành URL tuyệt đối, rồi kiểm tra lại trước khi fetch tiếp.

Trong code lab, hướng vá nằm ở cơ chế secure:

```js
await assertUrlAllowedEveryHop(currentUrl);
```

Nguyên tắc:

* URL ban đầu phải hợp lệ.
* Mỗi URL sau redirect cũng phải hợp lệ.
* Nếu redirect target trỏ tới IP nội bộ, link-local hoặc localhost thì dừng ngay.

Các dải cần chặn tối thiểu:

```text
0.0.0.0/8
10.0.0.0/8
127.0.0.0/8
169.254.0.0/16
172.16.0.0/12
192.168.0.0/16
::1
fc00::/7
fe80::/10
```

Trong lab, target quan trọng nhất là:

```text
169.254.169.254
```

### 3.3. Dùng allowlist host rõ ràng

Nếu ứng dụng chỉ cần fetch từ một số service nội bộ cụ thể, hãy dùng allowlist thay vì blacklist.

Ví dụ trong lab:

```text
ALLOWED_FETCH_HOSTS=redirect-server
```

Allowlist giúp giới hạn bề mặt tấn công. Tuy nhiên, allowlist URL ban đầu vẫn chưa đủ; redirect target cũng phải được kiểm tra lại.

### 3.4. Resolve DNS trước khi quyết định cho phép

Không nên chỉ kiểm tra chuỗi hostname bằng regex. Hostname có thể resolve về IP nội bộ.

Luồng kiểm tra an toàn:

```text
parse URL -> lấy hostname -> DNS lookup -> kiểm tra IP trả về -> fetch
```

Nếu bất kỳ IP nào thuộc dải bị cấm, request phải bị chặn.

### 3.5. Chỉ cho phép redirect status chuẩn

Không nên xử lý mọi status `3xx` như redirect hợp lệ.

Nên giới hạn vào các status phổ biến và được định nghĩa rõ:

```text
301, 302, 303, 307, 308
```

Nếu gặp status lạ như `305`, ứng dụng nên trả lỗi chung và dừng follow redirect.

### 3.6. Không trả diagnostic chain cho client

Diagnostic report không được chứa dữ liệu thô từ upstream.

Không nên trả về:

```json
{
  "chain": [...],
  "headers": {...},
  "body": "..."
}
```

Nên trả lỗi tối giản:

```json
{
  "ok": false,
  "error": "upstream manifest is invalid"
}
```

Log chi tiết, nếu cần, chỉ nên ghi ở server-side và phải được redact:

```text
URL nội bộ -> [redacted]
Authorization/Token/Secret -> [redacted]
response body -> không log
```

---

## 4. Cách vá ở Tầng Hạ tầng

### 4.1. Cô lập network đúng hướng

Lab đã cô lập các container với Internet, nhưng SSRF trong bài không cần Internet. Kẻ tấn công lợi dụng chính đường đi nội bộ:

```text
victim -> redirect-server -> imds-mock
```

Vì vậy cần đảm bảo service web không có route tới metadata service nếu không cần thiết.

### 4.2. Bảo vệ IMDS

Trong môi trường cloud thật, nên bật các cơ chế bảo vệ metadata service như:

* Yêu cầu session token cho metadata request.
* Giới hạn hop limit.
* Không cấp role quá rộng cho workload.

Trong lab, có thể hiểu tương đương là không để container ứng dụng web truy cập trực tiếp subnet `169.254.169.0/24` nếu nghiệp vụ không cần.

### 4.3. Giảm quyền credential

Credential runtime không nên có quyền đăng nhập console quản trị hoặc đọc toàn bộ object storage.

Nguyên tắc:

* Cấp quyền tối thiểu.
* Tách credential đọc public content khỏi credential quản trị.
* Không dùng cùng secret cho ứng dụng và console quản trị.
* Có rotation khi phát hiện rò rỉ.

---

## 5. Kiểm thử Sau khi Vá

Chạy ứng dụng ở secure mode:

```bash
LAB_MODE=secure docker compose up --build
```

Sau đó chạy regression test:

```bash
./tests/test_secure.sh
```

Các điều kiện cần đạt:

* Direct metadata request bị chặn.
* Redirect tới metadata bị chặn trước khi fetch.
* Redirect status lạ không làm dump diagnostic chain.
* Response không chứa `FLAG{`, `AccessKeyId`, `SecretAccessKey`, `FakeSessionToken`.
* Ứng dụng vẫn giữ được luồng hợp lệ như login và redirect nội bộ `/health`.

Payload từng dùng để leak credential phải không còn trả dữ liệu nhạy cảm:

```http
GET /auth/callback?return_url=http%3A%2F%2Fredirect-server%3A5000%2Fredir%3Fto%3DaHR0cDovLzE2OS4yNTQuMTY5LjI1NC9sYXRlc3QvbWV0YS1kYXRhL2lhbS9zZWN1cml0eS1jcmVkZW50aWFscy9GTEFHe2ltZHNfcm9sZV9kaXNjb3ZlcnlfdmlhX3JlZGlyZWN0X3N0YXRlfQ%26stopAt%3D7 HTTP/1.1
Host: localhost:5003
Connection: close
```

Response an toàn có thể là:

```json
{
  "ok": false,
  "error": "upstream manifest is invalid"
}
```

hoặc:

```json
{
  "ok": false,
  "error": "blocked redirect target"
}
```

Miễn là không lộ chain, URL nội bộ, hoặc body credential.

---

## 6. Tổng kết

Lỗ hổng trong lab không nằm ở một payload đơn lẻ mà nằm ở tổ hợp nhiều sai sót:

* Server-side fetch nhận URL do người dùng kiểm soát.
* Chỉ validate URL ban đầu.
* Follow redirect mà không kiểm tra từng hop.
* Diagnostic report trả dữ liệu upstream cho client.

Cách vá đúng là phòng thủ theo nhiều lớp: validate từng hop, chặn dải IP nội bộ, dùng allowlist, không dump diagnostic data, cô lập metadata service và giảm quyền credential. Khi các lớp này cùng hoạt động, redirect loop không còn đủ để biến SSRF thành credential leak.
