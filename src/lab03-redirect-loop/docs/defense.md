# Defense - SSRF Allowlist, Egress Control, Redirect Policy

`defense/` là bản vá của `victim/` cho chuỗi SSRF qua redirect loop. Thiết kế phòng thủ không dựa vào một blacklist đơn lẻ, mà kết hợp ba lớp:

- Allowlist URL mà ứng dụng được phép server-side fetch.
- Network egress control để container ứng dụng không có route tới metadata network.
- Redirect policy rõ ràng cho từng hop, không trả diagnostic chain cho client.

---

## 1. Lỗi trong `victim`

Trong `victim/src/redirect-state.js`, ứng dụng chỉ kiểm tra URL ban đầu:

```js
await assertInitialUrlAllowed(startUrl);
```

Sau đó mỗi `Location` mới được resolve và follow mà không kiểm tra lại:

```js
currentUrl = new URL(response.headers.location, currentUrl).toString();
continue;
```

Nếu URL ban đầu là `redirect-server`, request được chấp nhận. Redirect hop sau có thể trỏ tới `http://169.254.169.254/...`, làm server tự fetch IMDS.

Ngoài ra, khi gặp redirect status không có trong `REDIRECT_CODE`, ví dụ `305`, `victim` bật `errorState`:

```js
if (!transition && !ctx.errorState) {
  ctx.errorState = {
    hop,
    reason: 'undefined redirect transition',
    statusCode: response.statusCode,
  };
}
```

`server.js` sau đó trả `diagnosticReport(ctx)`, trong đó `ctx.chain` chứa URL, header và body của các hop. Đây là kênh làm lộ `FLAG{`, `AccessKeyId`, `SecretAccessKey` và dữ liệu IMDS.

---

## 2. Allowlist và kiểm tra từng hop

Trong `defense/src/security.js`, allowlist được đọc từ biến môi trường:

```js
const SAFE_HOSTS = new Set(
  (process.env.ALLOWED_FETCH_HOSTS || 'redirect-server')
    .split(',')
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean)
);
```

`docker-compose.secure.yml` đặt allowlist tối thiểu:

```yaml
environment:
  - LAB_MODE=secure
  - ALLOWED_FETCH_HOSTS=redirect-server
```

Secure fetch gọi `assertUrlAllowedEveryHop()` cho URL ban đầu và mọi URL mới sau redirect:

```js
await assertUrlAllowedEveryHop(startUrl);

currentUrl = new URL(response.headers.location, currentUrl).toString();
await assertUrlAllowedEveryHop(currentUrl);
```

Policy này có hai ý chính:

- Chỉ host nằm trong allowlist mới được bỏ qua kiểm tra DNS private range.
- Host không nằm trong allowlist phải được parse, resolve DNS và chặn nếu trỏ tới loopback, private, link-local hoặc IPv6 local range.

Các dải bị chặn gồm:

```text
0.0.0.0/8, 10.0.0.0/8, 127.0.0.0/8,
169.254.0.0/16, 172.16.0.0/12, 192.168.0.0/16,
::1, fc00::/7, fe80::/10
```

Vì vậy redirect tới `169.254.169.254` bị chặn trước khi ứng dụng fetch target cuối.

---

## 3. Network egress control

Application-level validation vẫn cần thêm lớp hạ tầng. Trong `docker-compose.secure.yml`, `victim` chỉ nằm trong `lab_public`:

```yaml
victim:
  networks:
    lab_public:
      aliases:
        - victim
```

`victim` không còn được gắn vào `cloud_internal`, nơi chứa IMDS mock:

```yaml
imds-mock:
  networks:
    cloud_internal:
      ipv4_address: 169.254.169.254
```

MinIO vẫn được gắn vào `lab_public` để luồng nghiệp vụ đọc chapter tiếp tục hoạt động:

```yaml
minio:
  networks:
    lab_public:
      aliases:
        - minio
    cloud_internal:
      aliases:
        - minio
```

Như vậy bản defense có nguyên tắc egress tối thiểu:

- `victim` thấy `redirect-server` để phục vụ bài lab và các manifest hợp lệ.
- `victim` thấy `minio` cho chức năng đọc chapter.
- `victim` không có route trực tiếp tới `imds-mock` trong `cloud_internal`.

Trong hệ thống thật, lớp này tương ứng với egress firewall, Kubernetes NetworkPolicy, security group hoặc service mesh egress policy: workload web không được phép gọi metadata endpoint hay subnet quản trị nếu không có nhu cầu nghiệp vụ.

---

## 4. Redirect policy

Trong `defense/src/redirect-state.js`, secure mode chỉ chấp nhận các redirect status chuẩn:

```js
const SECURE_REDIRECT_CODES = new Set([301, 302, 303, 307, 308]);
```

Khi gặp status lạ như `305`, ứng dụng dừng bằng lỗi chung:

```js
if (!SECURE_REDIRECT_CODES.has(response.statusCode)) {
  const err = new Error('upstream manifest is invalid');
  err.status = 502;
  throw err;
}
```

Policy này giúp tránh trạng thái nửa lỗi nửa tiếp tục follow redirect. Unknown `3xx` không được dùng làm trigger bật diagnostic mode.

---

## 5. Giảm thông tin trả về client

Ở secure mode, chain nội bộ chỉ lưu metadata tối thiểu:

```js
ctx.chain.push({
  hop,
  url: currentUrl,
  statusCode: response.statusCode,
});
```

Khi có lỗi `5xx`, `server.js` chuẩn hóa response:

```js
const message = LAB_MODE === 'secure' && status >= 500
  ? 'upstream manifest is invalid'
  : err.message;
```

Client không nhận `ctx.chain`, header, body upstream, URL nội bộ hoặc credential. Nếu cần debug trong hệ thống thật, log chi tiết phải nằm phía server và được redact secret.

---

## 6. Kiểm chứng

Chạy môi trường secure:

```bash
docker compose -f docker-compose.secure.yml up --build -d
```

Chạy regression:

```bash
./tests/test_secure.sh
```

Kỳ vọng:

- Direct request tới `169.254.169.254` bị chặn.
- Redirect chain tới `169.254.169.254` bị chặn trước khi fetch IMDS.
- Status `305` không làm lộ diagnostic chain.
- Response không chứa `FLAG{`, `AccessKeyId`, `SecretAccessKey`, `FakeSessionToken` hoặc `169.254.169.254`.

Kiểm tra khác biệt chính:

```bash
diff -qr victim defense
```

Các file quan trọng trong bản vá:

```text
defense/src/security.js
defense/src/redirect-state.js
defense/src/server.js
docker-compose.secure.yml
```
