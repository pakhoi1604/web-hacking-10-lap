# Thiết lập Lab07

Yêu cầu Docker Compose và cổng localhost `3007` còn trống.

```bash
cd lab/lab07-nextjs-cache-chain
./script.sh check
./script.sh up 14.2.6
docker compose ps
```

Sau khi health check là `healthy`, thực hiện CP1 → CP3 trong `docs/`, hoặc
chạy `./script.sh run`. Dừng fixture bằng `./script.sh down`.
