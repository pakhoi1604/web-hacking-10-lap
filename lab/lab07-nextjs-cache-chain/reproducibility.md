# Reproducibility — Lab 07 Next.js Cache, and Chains (Native Replay)

Môi trường pin, một lệnh dựng lại toàn bộ bằng chứng M3 cho cặp phiên bản dễ tổn thương/đã vá.

## Yêu cầu
- Docker + Docker Compose v2
- Node.js ≥ 18 (chạy `tests/regression.mjs` + `tests/browser-runner/browser-replay.mjs`; không cần `npm install` ở host)

## Pinned environment
- App image base: `node:20.18.1-bookworm-slim@sha256:b2c8e0eb8a6aeeae33b2711f8f516003e27ee45804e270468d937b3214f2f0cc` (xem `victim/Dockerfile`, `defense/Dockerfile`).
- Browser runner base: `mcr.microsoft.com/playwright:v1.61.1-noble@sha256:5b8f294aff9041b7191c34a4bab3ac270157a28774d4b0660e9743297b697e48` (xem `tests/browser-runner/Dockerfile`).
- Cặp phiên bản Next.js đặt qua build arg `NEXT_VERSION`:
  - **14.2.6** — dễ tổn thương (native replay bật), bind `127.0.0.1:3007`.
  - **14.2.10** — đã vá, bind `127.0.0.1:3008` (secure overlay).
- Runtime dependency pin theo `victim/package-lock.json` (Next `14.2.6` khai báo trong `victim/package.json`).
- Runner host: Node `v25.9.0` (ghi vào `runnerNodeVersion` trong evidence).
- Bind chỉ `127.0.0.1` — không phơi ra ngoài.

## Chạy nhanh
```bash
# Profile dễ tổn thương (14.2.6, cổng 3007)
./script.sh up                 # dựng victim
./script.sh run                # DoS native replay → evidence/dos-14.2.6/*
./script.sh run-xss            # stored XSS native replay → evidence/xss-14.2.6/*
./script.sh run-dos-browser    # tái hiện trên trình duyệt → evidence/dos-browser-14.2.6/*.png
./script.sh run-xss-browser    # → evidence/xss-browser-14.2.6/*.png
./script.sh down

# Profile đã vá (14.2.10, cổng 3008)
./script.sh up-secure
# lặp lại run/run-xss/... với NEXT_VERSION=14.2.10 (xem regress cho bản tự động)
./script.sh down-secure
```

## Cổng M3 (một lệnh, differential trước–sau)
```bash
./script.sh regress            # = node tests/regression.mjs
```
Dựng lần lượt 14.2.6 và 14.2.10; với mỗi phiên bản chạy native replay + browser replay; assert **replay hiển thị** ở bản dễ tổn thương và **không hiển thị** ở bản đã vá; ghi `evidence/regression/summary.json` (`pass: true`).

## Kiểm tra tĩnh + unit
```bash
./script.sh check              # docker compose config + node --test tests/*.test.mjs
```

## Kết quả kỳ vọng

| Phiên bản | Nhãn | Cổng | nativeReplay | browserExecuted | dosReplayVisible |
|-----------|------|------|--------------|-----------------|------------------|
| 14.2.6  | vulnerable | 3007 | `true`  | `true`  | `true`  |
| 14.2.10 | patched    | 3008 | `false` | `false` | `false` |

`evidence/regression/summary.json` phải có `"pass": true` cho cả hai hàng.

## Evidence schema
- `evidence/{dos,xss}-<version>/digest-summary.json`: `nextVersion`, `runnerNodeVersion`, `externalCache`, và ba mẫu `baseline`/`poison`/`victim` (mỗi mẫu có `status`, `contentType`, `cacheControl`, `digest` SHA-256, `renderId`) + `nativeReplay`.
- `evidence/{dos,xss}-browser-<version>/*.png`: ảnh chụp trình duyệt (`baseline`/`poison`/`victim`) + `summary.json`.
- `evidence/regression/summary.json`: ma trận hai phiên bản với `expect`/`observed`/`pass`.

Oracle attacker-visible = digest/`renderId` của representation phát lại; log server chỉ là ground truth. Cache-key/cache-control là điều kiện, không phải oracle.

## Troubleshooting
- **Cổng 3007/3008 bận**: dừng tiến trình chiếm cổng hoặc đổi mapping trong compose.
- **Browser replay treo**: chạy `./script.sh logs` xem victim đã build xong Next chưa; profile chromium nằm trong runner, không cần cài host.
- **`nativeReplay` sai kỳ vọng sau nâng cấp Next**: đây là lab nhạy phiên bản; nếu 14.2.6 không còn replay, ghi "profile không còn thỏa điều kiện" thay vì sửa phép đo.
