# CP1: Nhận diện Redirect Topology như một Side Channel

## 1. Mục tiêu kỹ thuật

CP1 thiết lập điều kiện tạo ra XS-Leak trước khi nói đến tấn công. Attacker
không đọc được response cross-origin của login, nhưng hostname đích redirect
thay đổi theo role bí mật. Sinh viên phải phân biệt giữa **đọc trực tiếp bị
chặn** và **hành vi browser vẫn có thể quan sát gián tiếp**.

Mục tiêu học tập:

- hiểu redirect chain và browser connection management có thể tạo side-channel;
- hiểu Same-Origin Policy chặn direct read, không chặn mọi suy diễn về hành vi
  cross-origin của browser;
- nhận diện redirect topology phụ thuộc bí mật trước khi thử tấn công.

## 2. Quy trình khám phá

1. Khởi động lab, mở `http://auth.victim.test/lab` trong browser container.
2. Đăng nhập bằng `user / user`, rồi thực hiện first-party navigation tới
   `http://auth.victim.test/login`. Ghi lại hostname cuối cùng.
3. Đăng nhập lại bằng `admin / admin` và lặp lại quan sát.
4. Vẽ hai redirect chain. Chưa sử dụng attacker page ở bước này.
5. Từ attacker origin, giải thích vì sao JavaScript không thể đọc victim body,
   `Location` header, cookie hoặc destination document.
6. Xác định điều browser vẫn phải làm: schedule request tới một trong hai
   hostname đích khác nhau.

## 3. Tiêu chí hoàn thành

Bài nộp CP1 phải chứng minh các chain sau:

```text
user  -> auth.victim.test/login -> app.victim.test/dashboard
admin -> auth.victim.test/login -> admin.victim.test/dashboard
```

- Hai login response khác nhau ở redirect destination, không phải ở response
  body để attacker đọc.
- `admin.victim.test < ajjjjjjj.attacker.test < app.victim.test` theo thứ tự
  từ điển của hostname.
- Same-Origin Policy chặn direct read nhưng không ngăn browser thực hiện
  redirect navigation.

## 4. Evidence cần nộp

- Redirect diagram hoặc DevTools Network evidence cho mỗi account đã đăng nhập.
- Giải thích ngắn về cross-origin boundary.
- Giải thích vì sao hostname redirect phụ thuộc state là sensitive topology dù
  response body không bị đọc.

## 5. Kiểm tra tự động

Chạy regression suite của lab:

```bash
npm test
```

Suite chỉ xác minh local redirect contract. Nó không thay thế phần giải thích
CP1; sinh viên phải tự nhận diện điều kiện side-channel.
