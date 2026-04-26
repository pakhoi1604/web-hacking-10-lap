# Defense - Bản vá tối thiểu đặt trong folder `defense`

## 1. Phạm vi thay đổi

Bản defense này là bản vá tham khảo, được đặt riêng trong folder `defense/`.

Code gốc trong `victim/` được giữ nguyên để lab vẫn tái hiện được lỗ hổng.

Không thay đổi:

* `victim/src/redirect-state.js`
* `victim/src/server.js`
* `victim/src/security.js`
* `docker-compose.yml`
* `infra/redirect-server`
* `infra/imds-mock`
* `infra/minio-init`
* cấu hình MinIO
* cấu trúc network Docker

File defense được thêm:

```text
defense/victim/src/redirect-state.js
```

---

## 2. Lỗ hổng cần vá

Trong bản vulnerable, `victim` có transition table cho một số redirect status:

```text
301, 302, 303, 304
```

Khi redirect chain đi qua status không có trong bảng, ví dụ `305`, ứng dụng gán:

```text
reason = undefined redirect transition
```

Sau đó ứng dụng vẫn tiếp tục follow redirect và cuối cùng trả về diagnostic report chứa toàn bộ `ctx.chain`.

`ctx.chain` có thể chứa:

* URL nội bộ
* response header
* response body từ IMDS
* role name
* credential giả lập

Đây là nguyên nhân làm payload ở CP3/CP4 đọc được dữ liệu trong:

```text
http://169.254.169.254/latest/meta-data/iam/security-credentials/
```

---

## 3. Bản vá trong folder `defense`

Thay vì đưa unknown redirect status vào `errorState`, bản defense giữ hành vi cũ là tiếp tục follow redirect, nhưng không bật diagnostic mode.

Code vá nằm trong:

```text
defense/victim/src/redirect-state.js
```

Đoạn thay đổi chính:

```js
const transition = REDIRECT_CODE[response.statusCode];
if (!transition) {
  // Defense: unknown 3xx statuses are followed without diagnostic mode.
  // This keeps legacy redirect behavior but prevents ctx.chain exfiltration.
  // Intentionally no-op: the next URL is resolved and followed below.
}
```

Ý nghĩa:

* `305`, `306`, `307`, hoặc các mã `3xx` khác không còn tạo `ctx.errorState`.
* Khi dùng bản defense thay cho file gốc, `server.js` không còn đi vào nhánh `diagnosticReport(ctx)`.
* Client không còn nhận `chain`, `headers`, hoặc `body` từ upstream.
* Payload redirect loop không còn dùng diagnostic report để exfiltrate IMDS body.

---

## 4. Vì sao đây là bản vá tối thiểu

Bản vá chỉ thay đổi một đoạn nhỏ trong logic xử lý redirect, nhưng đang được để riêng trong `defense/` thay vì ghi đè vào `victim/`.

Không đổi:

* source gốc trong `victim/`
* API route
* Docker network
* redirect-server
* IMDS mock
* MinIO
* biến môi trường `LAB_MODE`
* cơ chế fetch/follow redirect tổng thể

Cách này phù hợp với yêu cầu vá cơ bản nhất: không để redirect status thiếu trong transition table trở thành kênh leak diagnostic.

Nếu muốn áp dụng bản defense, thay thế file:

```text
victim/src/redirect-state.js
```

bằng:

```text
defense/victim/src/redirect-state.js
```

---

## 5. Giới hạn của bản vá

Bản vá này chặn kênh leak qua diagnostic report, nhưng không phải bản vá SSRF hoàn chỉnh.

Sau khi vá:

```text
victim -> redirect-server -> 169.254.169.254
```

có thể vẫn xảy ra ở phía server nếu ứng dụng tiếp tục follow redirect. Tuy nhiên response body từ IMDS không còn được trả về client qua `ctx.chain`.

Để vá hoàn chỉnh hơn, cần kết hợp thêm:

* validate URL ở từng redirect hop
* chặn dải IP nội bộ/link-local như `169.254.0.0/16`
* resolve DNS trước khi fetch
* không trả diagnostic body/header cho client
* giảm quyền credential nội bộ

Các biện pháp này đã được phân tích trong `docs/cp6.md`.

---

## 6. Kỳ vọng sau khi vá

Payload dùng status `305` để kích hoạt diagnostic state không còn trả:

```text
upstream diagnostic report
chain
FLAG{
AccessKeyId
SecretAccessKey
FakeSessionToken
```

Ứng dụng có thể vẫn trả lỗi parse manifest như:

```json
{
  "ok": false,
  "error": "upstream manifest is invalid"
}
```

Đây là kết quả mong muốn cho bản vá tối thiểu: request thất bại mà không làm lộ dữ liệu nội bộ.
