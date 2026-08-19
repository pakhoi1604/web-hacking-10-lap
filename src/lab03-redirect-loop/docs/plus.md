# Điểm cộng: Thâm nhập Hệ thống lưu trữ (MinIO Web Console Access)

## 1. Mục tiêu Kỹ thuật

Mục tiêu của CP5 là sử dụng bộ định danh **Access Key** và **Secret Key** đã trích xuất thành công từ IMDS ở CP4 để chiếm quyền truy cập vào giao diện quản trị **MinIO Console**. 

Sinh viên sẽ thực hiện khám phá các thùng chứa dữ liệu (Buckets) từ trình duyệt để tìm kiếm và tải xuống tập tin bí mật cuối cùng.

**Thông tin truy cập đã thu thập:**
* **Access Key (Username):** `ec2datasynckey`
* **Secret Key (Password):** `FLAG{imds_secret_access_key_leaked}`
* **Console URL:** `http://127.0.0.1:9001`

---

## 2. Ý tưởng Khai thác

Trong mô hình hạ tầng của MangaSync, dịch vụ MinIO được cấu hình để sử dụng chung bộ khóa định danh với thực thể `victim`. Điều này mô phỏng lỗi quản trị định danh (IAM Misconfiguration), nơi một mã khóa bị rò rỉ từ ứng dụng web có thể mở toang cánh cửa vào toàn bộ kho lưu trữ dữ liệu của doanh nghiệp.

Thay vì dùng các lệnh kỹ thuật phức tạp, kẻ tấn công lúc này có thể sử dụng trình duyệt để thao tác trực tiếp trên dữ liệu như một quản trị viên thực thụ.

---

## 3. Quy trình Thực hiện trên Trình duyệt

### Bước 1: Truy cập Giao diện Quản trị
Mở trình duyệt trên máy cá nhân và truy cập vào địa chỉ:
`http://127.0.0.1:9001`

### Bước 2: Đăng nhập bằng thông tin rò rỉ
Tại màn hình đăng nhập của MinIO, sử dụng bộ định danh đã lấy được từ CP4:
* **Username:** Nhập Access Key đã tìm thấy (`ec2datasynckey`).
* **Password:** Nhập Secret Key chứa Flag (`FLAG{imds_secret_access_key_leaked}`).

### Bước 3: Khám phá Object Browser
Sau khi đăng nhập thành công, chọn mục **"Object Browser"** ở menu bên trái:
1.  Quan sát danh sách các Buckets hiện có. Bạn sẽ thấy các Bucket như `manga-public` (dùng cho ứng dụng) và các Bucket nội bộ khác.
2.  Tìm kiếm Bucket chứa dữ liệu nhạy cảm (ví dụ: `manga-private` hoặc các thư mục không được công khai trên ứng dụng MangaSync).

### Bước 4: Trích xuất Flag cuối cùng
1.  Truy cập vào Bucket nhạy cảm đã tìm thấy.
2.  Tìm tập tin có tên như `final-flag.txt` hoặc `secret_data.txt`.
3.  Sử dụng tính năng **Download** của MinIO Console để tải tập tin về máy.

---

## 4. Kết quả & Tổng kết Lab

Khi mở tập tin vừa tải về, sinh viên sẽ nhận được Flag hoàn tất chuỗi tấn công:

```text
FLAG{...}
```

**Phân tích hậu quả (Impact Analysis):**
* **Mất kiểm soát dữ liệu:** Toàn bộ dữ liệu trong kho lưu trữ (bao gồm cả dữ liệu công khai và dữ liệu mật) đã bị chiếm đoạt.
* **Mạo danh định danh:** Kẻ tấn công không cần phá vỡ lớp bảo mật của MinIO mà chỉ đơn giản là sử dụng quyền hạn "hợp lệ" đã bị rò rỉ từ một ứng dụng Web thiếu an toàn.

> [!SUCCESS]
> **Hoàn tất chuỗi Lab:** Bạn đã chứng minh thành công con đường từ một lỗi logic xử lý URL đơn giản dẫn đến việc sụp đổ hoàn toàn hàng rào bảo mật hạ tầng lưu trữ.

