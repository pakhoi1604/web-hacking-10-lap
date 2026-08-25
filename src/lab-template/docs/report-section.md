# Khung mục báo cáo tùy chọn cho một kỹ thuật

> Đây là tài liệu hỗ trợ viết báo cáo, không thuộc hợp đồng chạy của lab.
> Đánh số theo chương thực tế và chỉ giữ các mục có bằng chứng.

## X.1  Mô tả vấn đề và mô hình đe dọa
### X.1.1  Phát biểu vấn đề
### X.1.2  Mô hình đe dọa (tài sản, năng lực attacker, giả định khóa)

## X.2  Cơ chế kỹ thuật
### X.2.1  Invariant bị phá vỡ / logic gap
### X.2.2  Oracle hoặc kênh quan sát
### X.2.3  Điều kiện và giới hạn

## X.3  Thiết kế và hiện vật lab
### X.3.1  Mục tiêu học tập và checkpoint (kèm ánh xạ Bloom + CLO)
### X.3.2  Kiến trúc và thành phần (hình vẽ vector)
### X.3.3  Chiến lược insecure/secure
### X.3.4  Checkpoint và bằng chứng

## X.4  Phòng thủ và giảm thiểu
### X.4.1  Ưu tiên xử lý nguyên nhân gốc
### X.4.2  Defense-in-depth và kiểm thử hồi quy

## X.5  Bài học cho thực tế

## X.6  Kết luận chương
Ghi chú ánh xạ (đưa vào chương Đánh giá, không lặp ở mỗi chương):
- Điền một dòng của kỹ thuật này vào **ma trận so sánh** (C/I/A, phát hiện,
  tiền đề, độ bền vá, nguyên nhân gốc).
- Điền một dòng vào **bảng ánh xạ Lab → CLO → PLO** và **ma trận maturity**.
- Không tự gán M3 chỉ vì có file regression; phải có môi trường pin, đối chứng và bằng chứng chạy.
