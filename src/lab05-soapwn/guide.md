## Ethical Use (Read First)

- Run this lab only on localhost or in a private Docker/Windows lab network.
- Do not expose any service from this lab to the public Internet.
- Do not test these techniques on external systems without explicit written authorization.
- Treat all markers/secrets as training data and focus on remediation after analysis.

---

# Lab Guide 05: SOAPwn (Transport Confusion trong .NET HTTP Client Proxy + WSDL)

> **Trạng thái độ chín (maturity): M0 / Extension.** Lab phụ thuộc Windows + .NET Framework nên **tuyến live hiện chưa được tái hiện**. Guide này tài liệu hóa **THIẾT KẾ** và **tuyến phân tích trace đã ghi (recorded-trace)**; **KHÔNG tuyên bố là live reproduction**. Mọi bước "chạy" dưới đây là *dự kiến khi tuyến live sẵn sàng*; hiện tại người học phân tích trace/fixture đã ghi lại.
>
> Nội dung căn cứ theo chương lý thuyết: `docs/thesis/content/08-chuong5-soapwn.tex`.

Kỹ thuật gốc (*SOAPwn: Pwning .NET Framework Applications Through HTTP Client Proxies and WSDL*, PortSwigger #5/2025) cho thấy một proxy SOAP kế thừa `HttpWebClientProtocol` không ép buộc concrete request type phải là `HttpWebRequest`. `WebRequest.Create` chọn implementation theo URI scheme; với `file://`, nó trả về `FileWebRequest` và gói SOAP bị ghi vào **luồng yêu cầu của tệp** thay vì gửi qua HTTP.

Lab là một **tái dựng bảo toàn cơ chế**. Phạm vi dừng ở **tệp đánh dấu (marker) trong thư mục riêng của process**. Đường dẫn UNC, xác thực NTLM, webshell, thực thi mã và RCE **nằm ngoài phạm vi**.

---

## Mục tiêu học tập theo thang Bloom (CP1–CP4)

Sau khi hoàn thành lab (hoặc phân tích trace đã ghi), người học có khả năng:

- **CP1 — Hiểu.** Trình bày ba khoảng hở logic: *transport gap* (proxy không enforce `HttpWebRequest`), *trust gap* (WSDL là đầu vào sinh mã chứ không phải metadata thụ động), và *phase gap* (đánh giá thất bại bằng exception ở response phase mà bỏ qua side effect ở request-stream phase).
- **CP2 — Vận dụng.** Chọn đúng WSDL fixture để tạo mỗi lớp oracle (`benign.wsdl` → O_http; `file-marker.wsdl` → O_file; `blocked-http.wsdl` → O_reject; `malformed.wsdl` → O_import) và đọc phản hồi attacker-visible (HTTP status, result code, lỗi đã chuẩn hóa).
- **CP3 — Phân tích.** Phân biệt oracle attacker-visible với ground truth (marker hash, concrete request type ở observer). Giải thích vì sao "invocation failed" **không** chứng minh state không đổi: side effect ghi tệp hoàn tất ở bước 3, trước exception content-type ở bước 5.
- **CP4 — Đánh giá.** Đánh giá một mitigation là *chặn nguyên nhân gốc*, *giảm tác động*, hay *che oracle*. Chỉ ra vì sao regression phải kiểm tra **state**, không chỉ response.

---

## Điều kiện tiên quyết

- **Môi trường (tuyến live, khi sẵn sàng):** Windows + .NET Framework 4.8.1; victim nhập WSDL runtime, sinh proxy kế thừa `SoapHttpClientProtocol`, gọi một operation cố định. Vì phụ thuộc nền tảng này, **tuyến live chưa được reproduce** trong repo hiện tại.
- **Môi trường (tuyến hiện hành):** phân tích **recorded trace / fixture** (WSDL mẫu, request type, stream event, marker hash) đã ghi lại — không cần chạy .NET.
- **Kiến thức:** SOAP/WSDL cơ bản, `soap:address`; mô hình `WebRequest.Create` chọn handler theo scheme; khái niệm oracle vs ground truth và root cause vs symptom.
- **Ranh giới:** chỉ chạy cục bộ; marker directory `C:/SoapwnLab/out/` là tài sản duy nhất; không Internet, SMB/UNC, executable sink, credential thật.

---

## Các bước thao tác

> Tuyến hiện hành = phân tích trace đã ghi. Các bước "invoke" là mô phỏng qua fixture, **không** phải live .NET call.

1. Đọc mô hình đe dọa và bốn control fixture trong `docs/thesis/content/08-chuong5-soapwn.tex`.
2. **Baseline:** với `benign.wsdl` (endpoint HTTP tới SOAP stub), quan sát oracle **O_http** — SOAP response hợp lệ.
3. **Transport oracle:** với `file-marker.wsdl` (endpoint `file://`), quan sát **O_file** — luồng SOAP được ghi vào tệp; proxy sau đó ném lỗi content-type vì filesystem không trả `text/xml`.
4. **Đối chiếu ground truth:** kiểm tra marker directory (hash tệp) và concrete request type ở observer để xác nhận `FileWebRequest` đã mở request stream. Ghi rõ: đây là ground truth, **không** phải bằng chứng attacker được phép dùng trong checkpoint khai thác.
5. **Policy control:** với `blocked-http.wsdl` (đúng scheme HTTP nhưng sai host/path), quan sát **O_reject** — bị chặn trước khi mở request stream.
6. **Import-error control:** với `malformed.wsdl` (WSDL sai cấu trúc), quan sát **O_import** — lỗi ở giai đoạn import/parse.
7. **Kiểm tra độ phân giải oracle:** xác nhận `file-marker.wsdl` tạo phản hồi **khác** `malformed.wsdl`. Nếu trùng, oracle chưa đủ phân giải.
8. **Secure mode (dự kiến):** endpoint được kiểm tra allowlist (scheme/host/port/path đã IDN-normalize) *sau khi proxy được tạo và trước invocation*; xác nhận quyết định allow/deny xảy ra **trước** `GetRequestStream`, marker không đổi, luồng SOAP hợp lệ vẫn đi qua.
9. **Regression:** kiểm tra **state** (marker hash không đổi ở secure mode), không chỉ "không còn thấy exception đặc trưng".

---

## Câu hỏi thảo luận

1. Vì sao "invocation failed" không chứng minh hệ thống không thay đổi trạng thái? Thứ tự side effect và exception nói gì?
2. Phân biệt vector tiếp cận (WSDL) với root cause (framework path không enforce concrete request type). Vá ở đâu mới là vá gốc?
3. `O_file` xuất hiện nhưng marker không đổi — kết luận gì? Marker đổi nhưng attacker chỉ nhận lỗi chung — primitive còn tồn tại không?
4. Vì sao chỉ kiểm tra URL *tải* WSDL là không đủ, trong khi `soap:address` có thể chỉ định endpoint khác?
5. File write có tự động là RCE không? Những điều kiện bổ sung nào (quyền ghi sink thực thi, định hình nội dung, component diễn giải tệp) mới nâng cấp tác động?
6. Least privilege giảm tác động của điều kiện nào trong chuỗi năm điều kiện? Nó có thay được endpoint allowlist không?

---

## Rubric chấm điểm

Dùng rubric CP1–CP4 dùng chung tại `docs/evaluation/rubric-cp1-cp4.md` (và Phụ lục E §E.3 của luận văn). Với maturity M0, checkpoint CP2 được đánh giá trên **phân tích trace đã ghi** thay vì live invocation; bằng chứng attacker-visible = HTTP status/result code/lỗi chuẩn hóa, ground truth = marker hash + concrete request type ở observer.

---

## Remediations (tóm tắt)

1. **Không import/compile proxy từ WSDL không tin cậy trong request path.** Sinh proxy ở build time từ service description đã review, quản lý phiên bản, kiểm tra integrity (phù hợp cảnh báo `ServiceDescriptionImporter` của Microsoft).
2. **Enforce final endpoint** sau khi proxy được tạo, trước invocation, bằng **positive allowlist** (scheme, IDN-normalized host, port, path). Kiểm tra URL tải WSDL là chưa đủ.
3. **Defense-in-depth:** least privilege; tách executable sink khỏi thư mục process ghi được; chặn outbound SMB; giới hạn WSDL import/compile; không cho chọn arbitrary method/serializer; pin phiên bản trong CI.
4. **Regression theo state:** một test chỉ xác nhận "không còn exception đặc trưng" có thể chấp nhận một bản vá *che oracle* nhưng vẫn giữ vulnerability-present state.
