# CP1 - Xác định endpoint để khai thác

## Muc Tieu

Tất cả các ec2 đều có một endpoint mặc định được tạo ra khi ec2 init. Đây là enpoint lưu các thông tin nhạy cảm như aws credential, iam,...
```text
http://169.254.169.254/latest/meta-data/iam/security-credentials/

``` 

Tìm được endpoint cho phép redirect tới các url khác

## Thuc Hien Tren Burp

1. Vao Burp Suite -> tại tab proxy quan sát các request trong quá trình đăng nhập
- Ta nhận thấy endpoint rediect sau khi đăng nhập:
```
GET /auth/callback?return_url=URL_HERE HTTP/1.1
Host: localhost:5003
```
2. Chuyển tiếp request xang repeater.
3. Thử thay return_url thành địa chỉ khác 
```
GET /auth/callback?return_url= HTTP/1.1
Host: localhost:5003
```