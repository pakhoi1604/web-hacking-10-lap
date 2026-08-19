# SOAPwn (Lab 05) — fixture transcript minh hoạ cơ chế Ohttp/Ofile

**Trạng thái:** Lab 05 ở mức **M0 / Extension** (phụ thuộc Windows + .NET Framework). Transcript
dưới đây là **bản minh hoạ dựng theo cơ chế đã tài liệu hoá** trong Chương 5 (§4.5), **không phải
capture từ một lần chạy live**. Mục đích: sinh viên không có Windows/.NET vẫn phân tích được quan hệ
nhân quả WSDL → generated proxy → request factory → side effect, và phân biệt hai lớp oracle
`Ohttp` / `Ofile`.

Các giá trị (`INVOCATION_OK`, `SOAP_RESPONSE_INVALID`, `ENDPOINT_DENIED`, `WSDL_INVALID`), thư mục
`C:/SoapwnLab/out/` và bốn fixture WSDL (`benign`, `file-marker`, `blocked-http`, `malformed`) đúng
theo hợp đồng lab; nội dung nhị phân/hash cụ thể sẽ do lần chạy live điền vào evidence.

---

## 0. Điểm vào (giống nhau ở mọi ca) — attacker-visible

```http
POST /lab/invoke HTTP/1.1
Host: 127.0.0.1:8080
Content-Type: application/json

{"fixture":"file-marker","correlationId":"c-8f31"}
```

Victim .NET nhận **tên fixture** (không nhận URL/method tuỳ ý), nhập WSDL, sinh proxy kế thừa
`SoapHttpClientProtocol`, rồi gọi một operation cố định. Endpoint lấy từ `soap:address` của WSDL.

## 1. Ca Ofile — insecure mode (fixture `file-marker`)

WSDL `file-marker.wsdl` đặt endpoint là `file://`:

```xml
<wsdl:port name="LabPort" binding="tns:LabBinding">
  <soap:address location="file:///C:/SoapwnLab/out/marker-c-8f31.bin"/>
</wsdl:port>
```

**Ground truth (observer, KHÔNG attacker-visible):** `WebRequest.Create("file://…")` trả về
`FileWebRequest`; nhánh `as HttpWebRequest` là `null` nên cấu hình HTTP bị bỏ qua nhưng request gốc
vẫn được dùng. `GetRequestStream()` mở luồng ghi tệp; SOAP envelope được serialize **vào tệp** rồi
đóng luồng — side effect hoàn tất **trước** khi có exception:

```
FileWebRequest.GetRequestStream() -> ghi vào C:/SoapwnLab/out/marker-c-8f31.bin:

<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body><Ping xmlns="urn:lab"><n>1</n></Ping></soap:Body>
</soap:Envelope>
```

Sau đó proxy chờ SOAP response `text/xml`; file handler không trả content-type đó → exception.

**Attacker-visible response (oracle Ofile):**

```http
HTTP/1.1 502 Bad Gateway
Content-Type: application/json

{"result":"SOAP_RESPONSE_INVALID","correlationId":"c-8f31"}
```

## 2. Ca Ohttp — baseline (fixture `benign`)

`benign.wsdl` đặt `soap:address` là một SOAP stub qua HTTP; proxy gửi HTTP thật và nhận SOAP response:

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"result":"INVOCATION_OK","correlationId":"c-1a20"}
```

## 3. Ca secure mode (cùng fixture `file-marker`, có endpoint allowlist)

Quyết định allow/deny chạy **trước** `GetRequestStream`; endpoint `file://` bị từ chối, không mở
request stream, **marker không đổi**:

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"result":"ENDPOINT_DENIED","correlationId":"c-8f31"}
```

---

## Câu hỏi phân tích (dùng được không cần Windows)

1. Vì sao `502 SOAP_RESPONSE_INVALID` (Ofile) **không** chứng minh "không có side effect"? Chỉ ra
   bước nào đã hoàn tất trước exception.
2. Phân biệt bằng chứng **attacker-visible** (result code) với **ground truth** (nội dung marker,
   concrete request type). Cái nào được dùng làm oracle trong checkpoint?
3. Vì sao chặn ở `ENDPOINT_DENIED` (trước `GetRequestStream`) là vá nguyên nhân gốc, còn "ẩn lỗi
   502" chỉ là che oracle?
4. `file://` ghi tệp có tự động là RCE không? Cần thêm điều kiện gì (executable sink, quyền ghi,
   thành phần tải/diễn giải tệp)?
