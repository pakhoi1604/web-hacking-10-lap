# Setup Lab03 Environment

## Yeu Cau

May chay lab can co:

```text
Docker
Docker Compose plugin
curl
bash
python 3
```

Kiem tra nhanh:

```bash
docker --version
docker compose version
curl --version
python --version
```

Lab chi nen chay local. Khong expose cac service ra Internet.

## Cau Truc Sau Khi Setup

```text
.
├── docker-compose.yml
├── victim/
├── infra/
│   ├── redirect-server/
│   ├── imds-mock/
│   └── minio-init/
└── tests/
```

Docker Compose tao cac service:

```text
victim
  Web app chinh, expose tai 127.0.0.1:5003

redirect-server
  Helper tao redirect chain

imds-mock
  Fake metadata service tai 169.254.169.254

minio
  Fake object storage

minio-init
  Khoi tao bucket/object cho MinIO
```

## Start Lab Insecure Mode

Insecure mode la mode mac dinh.

```bash
docker compose up --build
```

Neu muon chay background:

```bash
docker compose up --build -d
```

Kiem tra victim:

```bash
curl http://localhost:5003/health
```

Ket qua mong doi:

```json
{"ok":true,"service":"manga-datasync-gateway","mode":"insecure","navigation":{"callback":"/auth/callback","returnParameter":"return_url","localExample":"/dashboard/chapter/1","externalExample":"https://example.com/"},"upstreams":{"partnerRedirector":{"internalBaseUrl":"http://redirect-server:5000","healthUrl":"http://redirect-server:5000/health","manifestUrl":"http://redirect-server:5000/redir?manifest=1"}}}
```

`redirect-server` la hostname noi bo trong Docker network. Khi tao payload `return_url`, dung `http://redirect-server:5000`, khong dung `localhost`.

Mo web:

```text
http://localhost:5003
```

Tai khoan demo:

```text
username: user
password: manga2024
```

## Chay Checkpoint Insecure

Sau khi stack da start:

```bash
./tests/test_checkpoints.sh
```

Script nay kiem tra:

```text
CP1: login di qua /auth/callback
CP2: direct metadata bi chan
CP3: redirect SSRF blind, chua leak body
CP4: redirect chain kich hoat errorState
CP5: leak role discovery flag
CP6: leak fake credential flag
```

Neu pass, output se co cac dong:

```text
[PASS] CP1 PASS
[PASS] CP2 PASS
[PASS] CP3 PASS
[PASS] CP4 PASS
[PASS] CP5 PASS
[PASS] CP6 PASS
```

## Start Secure Mode

Secure mode bat defense:

```bash
LAB_MODE=secure docker compose up --build -d
```

Kiem tra:

```bash
curl http://localhost:5003/health
```

Ket qua mong doi:

```json
{"ok":true,"service":"manga-datasync-gateway","mode":"secure"}
```

Chay secure regression:

```bash
./tests/test_secure.sh
```

Script nay dam bao secure response khong chua:

```text
FLAG{
AccessKeyId
SecretAccessKey
FakeSessionToken
169.254.169.254
```

## Reset Ve Insecure Mode

Neu da chay secure mode va muon quay lai lab mac dinh:

```bash
docker compose up -d victim
```

Hoac rebuild toan bo:

```bash
docker compose up --build -d
```

Kiem tra lai:

```bash
curl http://localhost:5003/health
```

Mode nen la:

```text
insecure
```

## Dung Lab

Dung container:

```bash
docker compose down
```

Dung va xoa volume neu can reset MinIO data:

```bash
docker compose down -v
```

## Loi Thuong Gap

### Port 5003 da duoc su dung

Kiem tra process/container dang dung port:

```bash
docker compose ps
```

Dung stack cu:

```bash
docker compose down
```

### Docker network bi trung subnet

Lab dung subnet:

```text
172.30.0.0/24
169.254.169.0/24
```

Neu Docker bao overlap, kiem tra network cu:

```bash
docker network ls
docker network inspect <network-name>
```

Neu network cu cua chinh lab va khong con container nao dung, co the xoa:

```bash
docker network rm <network-name>
```

### Request bi sai encode

Khi gui `return_url` co nhieu tham so, dung `--data-urlencode`:

```bash
curl -G "http://localhost:5003/auth/callback" \
  --data-urlencode "return_url=http://redirect-server:5000/redir?to=http://169.254.169.254/latest/meta-data/iam/security-credentials/&stopAt=10"
```

Neu viet URL raw tren browser/proxy, phai encode `&`, `{`, `}` trong `return_url`.

### URL co FLAG{} bi mat dau ngoac

Victim da cau hinh curl voi `--globoff` de khong xu ly `{}` nhu glob pattern. Neu thay path bien tu:

```text
FLAG{imds_role_discovery_via_redirect_state}
```

thanh:

```text
FLAGimds_role_discovery_via_redirect_state
```

hay rebuild victim:

```bash
docker compose up --build -d victim
```
