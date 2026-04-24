Giai đoạn,Hoạt động của Sinh viên,Kỹ năng & Tư duy rèn luyện
1. Trinh sát (Discovery),"Dùng attacker-server để đếm xem victim-app cho phép tối đa bao nhiêu lần redirect trước khi ""gãy"" (ngưỡng maxRedirects). ",Tư duy Black-box: Xác định giới hạn của hệ thống thông qua thực nghiệm.
2. Xây dựng Oracle (Construction),"Tạo một script trên attacker-server động: Nếu nhận request từ victim-app, nó sẽ redirect 1 lần, 2 lần... cho đến khi đạt ngưỡng lỗi.",Kỹ năng Scripting: Tự động hóa việc tạo payload để tìm điểm nhạy cảm của server.
3. Khai thác (Extraction),"Thiết lập chuỗi: Victim -> Attacker -> Internal Target -> Attacker (Loop). Nếu Internal Target tồn tại, chuỗi redirect sẽ dài hơn và gây lỗi. ",Tư duy Logic: Kết hợp các thành phần rời rạc thành một chuỗi tấn công có mục đích.
4. Đối soát (Verification),Thay đổi trạng thái của Internal Target (Bật/Tắt container) và quan sát sự thay đổi của mã lỗi trả về cho client.,Phương pháp khoa học: Kiểm chứng giả thuyết bằng cách thay đổi biến số môi trường.


Điểm nhấn về Phòng thủ (Defense-in-depth)

Thay vì chỉ đưa ra bản vá, hãy yêu cầu sinh viên so sánh 3 cấp độ phòng vệ:

    Tầng Code: Cấu hình maxRedirects = 0 hoặc checkRedirect function để chặn các IP nội bộ (Private IPs) trong chuỗi redirect.

    Tầng Network (DevOps): Sử dụng Docker Network để áp dụng chính sách "Default Deny" cho các request đi ra ngoài (Egress control).

    Tầng App Logic: Triển khai "Generic Error Handling" để mọi lỗi SSRF đều trả về cùng một thông báo và mã lỗi (ví dụ: 400 Bad Request), triệt tiêu khả năng tạo Side-channel.

IMDSv1 