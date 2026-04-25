# Lab03 — MangaSync Navigation & State Pipeline

## Policy & Ethical Scope

Lab03 chỉ phục vụ mục đích học tập, phân tích hành vi hệ thống và xây dựng tư duy lập trình an toàn trong môi trường được kiểm soát.

- Thực hành trong phạm vi Docker network nội bộ.
- Không áp dụng các quan sát từ lab lên hệ thống thực tế khi chưa được cho phép.
- Mọi dữ liệu (credentials, metadata, flags) đều là giả lập phục vụ mục đích huấn luyện.
- Mục tiêu cuối cùng là phân tích logic, thiết kế giải pháp tối ưu hóa hệ thống và kiểm thử hồi quy.

README này tập trung vào cấu trúc hệ thống và luồng dữ liệu nghiệp vụ. Các bước thực hành chi tiết và hướng dẫn kiểm chứng được đặt riêng trong Lab Guide.

---

## Lab Summary

**MangaSync Navigation & State Pipeline** mô phỏng hệ thống điều hướng và đồng bộ hóa trạng thái sau khi xác thực của một nền tảng đọc truyện trực tuyến. 

Lab03 đặt ra một bài toán về **sự phối hợp giữa các tầng giao thức (Protocol Interaction)**: Khi một ứng dụng hiện đại phụ thuộc vào các thư viện mạng cấp thấp và các dịch vụ trung gian (CDN, Gateway), những sai biệt nhỏ trong cách xử lý dữ liệu có thể dẫn đến những hành vi hệ thống không mong đợi (unexpected behaviors).

---

## Core Message

> “Đừng giả định mọi mã trạng thái HTTP 3xx đều được xử lý an toàn và đồng nhất. Những trạng thái ít phổ biến hoặc đã cũ (như 305) thường bị bỏ qua trong logic nghiệp vụ, từ đó tạo ra những trạng thái lỗi (error states) mà qua đó, các thông tin nhạy cảm có thể bị trích xuất một cách gián tiếp.”

> Hệ thống được mô phỏng theo **EC2** và **S3**(Thông tin này sẽ rất huữ ích)

<details>
  <summary>🔍 Gợi ý kỹ thuật (Click để xem)</summary>
  <blockquote>
    Chúng tôi tin rằng ứng dụng đã chấp nhận thực hiện một vài bước redirect (nhưng sau đó gặp lỗi khi xử lý định dạng JSON).
  </blockquote>
</details>

---

## Learning Goals

Sau khi hoàn thành Lab03, sinh viên cần đạt được:

1. Khả năng phân tích luồng điều hướng phức tạp và tầm quan trọng của việc kiểm soát chuyển dịch trạng thái (state transition).
2. Hiểu rõ cách các thư viện mạng (như `libcurl`) tương tác với Application Logic thông qua các mã trạng thái HTTP đặc biệt.
3. Nhận diện rủi ro khi trả về dữ liệu chẩn đoán (diagnostic data) quá chi tiết cho người dùng cuối.
4. Phân biệt được lỗi phát sinh từ hạ tầng mạng và lỗi phát sinh từ logic xử lý dữ liệu của ứng dụng.
5. Thiết kế và triển khai các bản vá dựa trên nguyên tắc: Allowlist, Per-hop validation và Network isolation.

---

## Lab Scenario

Hệ thống MangaSync xử lý luồng sau xác thực thông qua một pipeline điều hướng đa bước:

1. Người dùng hoàn tất xác thực danh tính.
2. Hệ thống xử lý các tham số chuyển hướng để đưa người dùng về đúng ngữ cảnh (Dashboard, Chapter cuối đã đọc, hoặc liên kết từ đối tác).
3. Ứng dụng thực hiện truy xuất dữ liệu từ các nguồn tài nguyên nội bộ để chuẩn bị môi trường cho người dùng.

```text
Authentication Completion
        ↓
Navigation Parameter Processing (State Management)
        ↓
Resource Synchronization (Internal Fetch)
        ↓
Intermediate Transition Handling
        ↓
Diagnostic Trace Log (If Fail)
        ↓
Potential Information Leakage
```

Nhiệm vụ của sinh viên là đóng vai trò một kỹ sư bảo mật, thực hiện rà soát luồng điều hướng này để tìm ra các điểm mà dữ liệu nội bộ có thể bị rò rỉ thông qua các thông báo lỗi hệ thống.

---

## Architecture Overview

```text
                        ┌──────────────────────┐
                        │      User Agent      │
                        │  Browser / CLI Tool  │
                        └──────────┬───────────┘
                                   │
                                   ▼
                        ┌──────────────────────┐
                        │       victim         │
                        │ Express + node-libcurl│
                        │ MangaSync App Logic  │
                        └───────┬───────┬──────┘
                                │       │
                     lab helper │       │ isolated internal network
                                │       │
                                ▼       ▼
                 ┌─────────────────┐  ┌────────────────────┐
                 │ redirect-server │  │     imds-mock      │
                 │ Behavior Model  │  │ Internal Resource  │
                 └─────────────────┘  └──────────┬─────────┘
                                                  │
                                                  ▼
                                      ┌────────────────────┐
                                      │       minio        │
                                      │ Static Data Store  │
                                      └────────────────────┘
```


---

## Components

| Component | Purpose |
|---|---|
| `victim` | Ứng dụng MangaSync, chứa UI đăng nhập và logic xử lý điều hướng sau xác thực. Bao gồm cả cơ chế kiểm soát và chẩn đoán lỗi. |
| `redirect-server` | Dịch vụ hỗ trợ mô phỏng các hành vi điều hướng từ các hệ thống bên thứ ba (CDN, đối tác, hoặc Middleware). |
| `imds-mock` | Giả lập một dịch vụ cung cấp thông tin tài nguyên nội bộ, chỉ có thể truy cập từ bên trong mạng Docker. |
| `minio` | Hệ thống lưu trữ đối tượng chứa các dữ liệu truyện (Manga data), đại diện cho hạ tầng lưu trữ của nền tảng. |
| `tests` | Các script kiểm tra để xác nhận trạng thái hoạt động của hệ thống trước và sau khi áp dụng các thay đổi cấu hình. |

---

## Repository Layout

```text
.
├── defense/                  # Gợi ý về cấu hình an toàn và các bản vá mẫu
├── docker-compose.yml         # Môi trường thực thi Lab
├── docs/                      # Tài liệu bổ trợ và sơ đồ luồng dữ liệu
├── glossary.md                # Thuật ngữ chuyên ngành (SSRF, IMDS, SigV4...)
├── infra/
│   ├── imds-mock/             # Dịch vụ tài nguyên nội bộ
│   ├── minio-init/            # Khởi tạo dữ liệu mẫu cho kho lưu trữ
│   └── redirect-server/       # Mô hình hành vi điều hướng
├── readme.md                  # Tổng quan và chính sách an toàn
├── setup-lap-env.md           # Hướng dẫn thiết lập môi trường
├── tests/                     # Các kịch bản kiểm thử (Checkpoint & Regression)
└── victim/                    # Mã nguồn ứng dụng MangaSync
    ├── public/                # Giao diện người dùng
    └── src/                   # Logic xử lý điều hướng và định danh
```
