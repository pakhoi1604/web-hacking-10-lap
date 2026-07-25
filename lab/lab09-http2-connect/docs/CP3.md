# CP3 — Bản vá: phòng thủ forward proxy CONNECT

## Sinh viên học được gì

- Vì sao cùng **một** attacker (`client-solution`) mà giờ tunnel bị từ chối — và
  lớp phòng thủ nào chịu trách nhiệm.
- Cách **chứng minh** phòng thủ hoạt động đúng lý do (RBAC policy), chứ không phải
  proxy tình cờ hỏng — bằng bằng chứng log, không tin miệng.
- Vì sao **default-deny allow-list** đúng, còn denylist `:authority` là bịp; và vì
  sao "vá cấu hình" chưa đủ nếu binary còn dính CVE.

Kết thúc CP3 bạn phải trả lời được: *"cùng attack đó, giờ nó chết ở đâu, và tôi
lấy bằng chứng nào để nói chắc là do RBAC?"*

---

## 1. Xác nhận đã vá — patch gì, chặn điều kiện nào

Nhắc lại lỗ hổng lõi (CP2): điều kiện **#3 + #4** — proxy nhận CONNECT tới đích
động, không allowlist, không chặn nội bộ. Bản vá đánh trực tiếp vào đó, kèm hai
lưu ý quan trọng.

| Lớp | Chặn điều kiện | Cơ chế (Envoy) | Trạng thái |
| --- | --- | --- | --- |
| Default-deny CONNECT destinations | #3 | RBAC filter (`action: ALLOW`, `policies: {}`) → không đích nào được phép | **Thực thi** (config A) |
| Tắt extended CONNECT | #2 (gốc rễ) | `allow_connect: false` | **Thực thi** (config B, khuyến nghị) |
| Log theo request | quan sát | `access_log` + `%RESPONSE_CODE_DETAILS%` | **Thực thi** |
| Chặn dải RFC1918 | #4 | — | **Ngoài băng** (xem lưu ý) |

**Vì sao default-deny, không phải denylist `:authority`:** Envoy khớp **CONNECT
target (`host:port`)**, không phải header `:authority`, nên matcher viết cho
`internal-a` (thiếu port) **fail-open**. Denylist còn bị bypass bằng **IP literal**
(`172.28.244.20:80`) — RBAC header matcher là string/regex, không phải CIDR. Một
tập **ALLOW rỗng** từ chối mọi đích bất kể tên/IP/port. Lab này không có đích
CONNECT hợp lệ nào nên allow-list rỗng.

**Lưu ý #4 (thành thật):** chặn RFC1918 tại thời điểm resolve **không** biểu diễn
được trên đường DFP CONNECT của Envoy (không có knob "từ chối DNS trả private";
RBAC CIDR chỉ áp cho địa chỉ L3 downstream, không phải đích tunnel). Default-deny
đã phủ đích nội bộ bằng cách *không* allow-list nó. Kiểm soát private-range thực tế
là **egress policy mạng** (firewall/NetworkPolicy) — ngoài phạm vi proxy.

**Lưu ý CVE (vá cấu hình chưa đủ):** victim pin Envoy `1.34.1`. RBAC filter ở bản
`< 1.34.13` gộp header trùng trước khi khớp → **bypass RBAC bằng header trùng**
(CVE-2026-26308). Ảnh defense vì thế **nên** `>= 1.34.13` — proxy làm cứng phải là
proxy **đã vá**. Điểm tinh tế: CVE này bypass match kiểu **DENY**; config A dùng
ALLOW + policy **rỗng** (không match header nào) nên trick header-trùng không giả
được tư cách trong allow-set — config A vẫn vững cả trên 1.34.1. Bản vá *bắt buộc*
với biến thể denylist; đây thêm một lý do chọn default-deny. Vẫn pin `>= 1.34.13`
vì ship proxy dính CVE là bài học sai.

Chuẩn bị:

```bash
cd lab/lab09-http2-connect
./script.sh cp3          # down insecure -> up config A -> chạy differential
```

---

## 2. Cơ chế phòng thủ & vì sao có tác dụng

**Config A — RBAC default-deny.** Filter RBAC đứng **trước** `dynamic_forward_proxy`
trong chuỗi `http_filters`, nên nó phán quyết **trước khi** DFP resolve/dial:

```yaml
http_filters:
- name: envoy.filters.http.rbac
  typed_config:
    "@type": type.googleapis.com/envoy.extensions.filters.http.rbac.v3.RBAC
    rules:
      action: ALLOW
      policies: {}        # ALLOW + không policy nào khớp => từ chối tất cả
```

Vì sao có tác dụng: `action: ALLOW` nghĩa "cho qua nếu có policy khớp; còn lại từ
chối". `policies: {}` rỗng → không gì khớp → mọi CONNECT bị từ chối `:status 403`,
**trước** khi proxy chạm mạng nội bộ. Giữ nguyên `codec_type: HTTP2` +
`allow_connect: true` để CONNECT vẫn parse — nên ranh giới là quyết định **đích**,
không phải codec chết.

**Bằng chứng dương (không đoán).** `access_log` ghi lý do vào
`%RESPONSE_CODE_DETAILS%`:

```text
lab09-access method=CONNECT authority=internal-a:80 code=403 details=rbac_access_denied_matched_policy[none] flags=-
```

`details=rbac_access_denied_matched_policy[none]` chứng minh **RBAC policy** từ chối
— không phải DNS hỏng, mạng chết, hay proxy lỗi. Đây là điểm mấu chốt: "no flag"
một mình có thể do proxy hỏng; dòng log này mới nói *đúng lý do*.

**Config B — gốc rễ (`allow_connect: false`).** Nếu không cần CONNECT (ở đây không
cần), tắt hẳn là mạnh nhất: CONNECT không bao giờ được nâng thành tunnel → trả
`403`, không đích để phán quyết sai, không RBAC để lo vá. `./script.sh secure-strict`.

---

## 3. Differential — chứng minh đã vá

Cùng `client-solution`, chạy trên hai stack. Đây là bằng chứng, không phải đọc config.

| Kiểm tra | Insecure (victim) | Secure config A | Chứng minh điều gì |
| --- | --- | --- | --- |
| `tunnel -target internal-a:80` | trả `LAB09{...}` | `CONNECT failed: status 403`, **no flag** | tunnel bị chặn |
| access log | (không có) | `rbac_access_denied_matched_policy[none]` | **RBAC** chặn, không phải proxy hỏng |
| `scan` internal-a:80 | `open status 200` | `closed status 403` | đích nội bộ bị từ chối |
| SETTINGS handshake | `MAX_CONCURRENT_STREAMS=2` | `MAX_CONCURRENT_STREAMS=2` | proxy vẫn nói h2c → deny là quyết định **đích** |
| `/ready` | LIVE | LIVE | config nạp thành công, proxy không chỉ "chết" |
| config B `tunnel` | — | `CONNECT failed: status 403` (không nâng CONNECT) | gốc rễ: tắt feature |

Chạy contract tự động:

```bash
./script.sh cp3                                   # xem differential trực tiếp
LAB09_STACK=secure LAB09_RUNTIME=1 npm test       # defense-contract (secure up)
./script.sh regression                            # M3: cả ma trận + evidence, một lệnh
```

`LAB09_STACK` bảo đảm bộ test grader (đòi có flag) và defense (đòi không flag)
không bao giờ cùng chấm một stack.

---

## Bài nộp và kết luận

Nộp: output `client-solution -mode tunnel` trên secure (403, no flag), **dòng
access log `rbac_access_denied`** kèm `authority=internal-a:80`, bảng scan
`closed 403`, và bằng chứng codec vẫn sống (`MAX_CONCURRENT_STREAMS=2`). Kết luận
**giải thích nhân quả**: cùng kỹ thuật CP1→CP2→CP2b, bản vá chặn ở lớp
**RBAC default-deny trên Envoy đã vá CVE** (chứng minh bằng log, không phải "no
flag" suông); và nếu không cần CONNECT thì `allow_connect:false` là fix gốc rễ
mạnh hơn. Chặn RFC1918 thật sự là egress policy mạng, ngoài phạm vi proxy.
