# CP3 — Native replay gate

Ngay sau CP2, gửi request không có query hoặc crafted header:

```bash
curl -i -H 'User-Agent: CLEAN-VICTIM' http://127.0.0.1:3007/poc
```

Chỉ pass khi response chứa `render-id` và marker từ poison request. Nếu response
là HTML mới với marker `clean`, ghi kết quả âm; không thêm proxy cache.
