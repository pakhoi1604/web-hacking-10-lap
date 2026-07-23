# Lab 07 — Next.js native cache replay

## Mục tiêu

Lab chỉ nghiên cứu CVE-2024-46982 trên victim localhost. Không có Nginx, CDN,
reverse proxy cache, service worker hay application cache. Kết quả chỉ được gọi
là native replay khi request sạch nhận representation đã được tạo bởi request
poison.

## Khởi động

```bash
cd lab/lab07-nextjs-cache-chain
./script.sh check
./script.sh up 14.2.6
curl -i http://127.0.0.1:3007/poc
```

Chờ health check của container thành `healthy` trước khi chạy checkpoint.

## Checkpoint

1. [CP1 — SSR baseline](docs/CP1.md)
2. [CP2 — data request và classification](docs/CP2.md)
3. [CP3 — native replay gate](docs/CP3.md)

Chạy transcript tự động:

```bash
./script.sh run
```

Runner ghi evidence vào `evidence/<next-version>/`. Exit code `0` chỉ có nghĩa
là native replay đã được quan sát; exit code `1` là kết quả nghiên cứu âm,
không phải lý do để thêm cache ngoài.

## Đối chiếu bản vá

```bash
./script.sh down
./script.sh up 14.2.10
./script.sh run
```

Phiên bản 14.2.10 là control đã vá. Nó phải giữ normal `/poc` là HTML mới.

## An toàn

Chỉ dùng `127.0.0.1:3007`, marker vô hại và dữ liệu giả. Không gửi crafted
request đến hệ thống bên ngoài phạm vi lab.
