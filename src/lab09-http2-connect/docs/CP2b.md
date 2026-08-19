# CP2b — Oracle mở / đóng / nghẽn

## Sinh viên học được gì

- Vì sao một tunnel có thể biến thành **oracle dò cổng nội bộ**: mỗi kết quả kết
  nối để lại một tín hiệu quan sát được.
- Vì sao phải phân biệt **"đóng"** với **"nghẽn"** — ghi nhầm hai nhánh này làm
  sai toàn bộ kết quả scan.
- Vì sao một claim bảo mật chỉ đáng tin khi nhánh của nó **thực sự kích được**
  (không vacuous), và cách pin cấu hình để nhánh đó xảy ra tất định.

Kết thúc CP2b bạn phải trả lời được: *"nhìn tín hiệu nào để biết cổng đóng, và tín
hiệu nào để biết mình bị nghẽn — hai cái đó khác nhau ở đâu?"*

---

## 1. Xác nhận lỗ hổng — tunnel rò rỉ trạng thái cổng nội bộ

Nối tiếp CP2: một khi CONNECT tới đích động chạy được, **kết quả của mỗi lần nối
chính là một oracle**. Proxy vô tình chuyển tiếp trạng thái TCP nội bộ ra ngoài:

- Cổng **có listener** → tunnel mở → `:status 200`.
- Cổng **không listener** → TCP refuse tức thì → Envoy trả `:status 503`.

Vì sao đây là lỗ hổng chứ không chỉ là "hành vi bình thường": attacker đứng ngoài
mạng `internal` vẫn **suy ra được** cổng nào mở bên trong, chỉ bằng cách đọc
`:status`. Đó là do proxy dịch trung thực trạng thái upstream thành tín hiệu
downstream — không hề che.

Nhưng có một nhánh thứ ba dễ đọc nhầm: **nghẽn** (vượt trần stream). `attacker/
targets.txt` cố ý để **4** đích, lớn hơn cap `MAX_CONCURRENT_STREAMS=2`, đúng để
kích được nhánh này:

```text
internal-a:80     # có listener  -> mở
internal-a:9999   # không listener -> đóng (refuse tức thì)
internal-a:81     # không listener -> đóng
internal-a:82     # không listener -> đóng
```

> Vì sao cap được pin xuống 2 (`victim/envoy.insecure.yaml`): để mặc định ~100
> thì nhánh nghẽn gần như không bao giờ xảy ra, và câu "phân biệt được nghẽn với
> đóng" sẽ **vacuous** — nói mà không chứng minh được. Pin thấp làm nhánh đó tất
> định.

Chuẩn bị:

```bash
cd lab/lab09-http2-connect
./script.sh up
docker compose ps            # chờ proxy = healthy
```

> **Chạy các lệnh tấn công trong web terminal.** Mở `http://127.0.0.1:7681` → shell
> **bên trong container `attacker`** (`/app`). Gõ thẳng `client` bên dưới, không cần
> `docker compose exec`. (`./script.sh up` phía trên là lệnh **host**.)

---

## 2. Payload — hai chế độ, mỗi chế độ kích một nhánh có chủ đích

**Nhánh mở/đóng — `scan` (tôn trọng cap):**

```bash
client -mode scan
```

```text
# connected h2c to proxy:10000 ; server MAX_CONCURRENT_STREAMS=2
internal-a:80          open       status 200
internal-a:9999        closed     status 503
internal-a:81          closed     status 503
internal-a:82          closed     status 503
```

Vì sao `scan` cho bảng sạch: nó gửi theo **từng đợt ≤ `MAX_CONCURRENT_STREAMS`**
nên không tự trip nhánh nghẽn. Then chốt là sau khi phân loại mỗi stream, client
gửi `RST_STREAM(CANCEL)` để **giải phóng slot một cách tất định** — theo RFC 7540
§5.1.2 một stream half-closed vẫn tính vào cap, nên nếu không hủy tường minh, đợt
sau sẽ vô tình vượt trần. Đây là chỗ dễ sai nhất khi tự viết scanner.

Cách phân biệt **đóng** ở đây: cổng đóng là **refuse tức thì** — `internal-a`
không có listener ở 9999/81/82 → TCP connection-refused → Envoy trả `503` ngay.
Cố ý **không** dùng cổng firewall-DROP, vì DROP sẽ timeout và trông y hệt nghẽn.

**Nhánh nghẽn — `throttle` (chủ ý vượt cap):**

```bash
client -mode throttle
```

```text
# connected h2c to proxy:10000 ; server MAX_CONCURRENT_STREAMS=2
# bursting 4 concurrent CONNECT to internal-a:80 (cap=2)
internal-a:80          throttled  connection torn down: exceeded MAX_CONCURRENT_STREAMS=2 (respect cap & retry; NOT closed)
...
```

Vì sao payload này lộ ra hành vi thật của proxy: trên **Envoy v1.34** (bản pin
trong lab), khi client mở nhiều stream hơn `MAX_CONCURRENT_STREAMS` đã quảng bá,
Envoy coi đó là vi phạm protocol phía downstream và **đóng toàn bộ kết nối** —
không `RST_STREAM REFUSED_STREAM` per-stream, không GOAWAY; ngay cả stream trong
cap cũng mất. Kiểm chứng bằng frame trace:

```bash
LAB09_DEBUG=1 client -mode throttle -n 3
```

Sẽ thấy client đọc `WINDOW_UPDATE`, `SETTINGS ACK` rồi `EOF` — **không** frame
`RST_STREAM`/`GOAWAY` nào trước khi đóng.

### Đáp án — block `classify` (CP2b)

Nguồn đầy đủ: `attacker/attack_solution.go`. `classify` là "bộ não oracle": ánh xạ
một frame response thành phán quyết cho stream đó; vòng đọc frame trong `h2conn.go`
gọi nó. `ok=false` nghĩa là frame không kết luận stream nào (vòng đọc bỏ qua).
Then chốt phân biệt: RST `REFUSED_STREAM`/`ENHANCE_YOUR_CALM` → **throttled** (lùi
lại & thử lại), RST mã khác → **closed** (cổng bị từ chối).

```go
func classify(f http2.Frame) (streamID uint32, status, detail string, ok bool) {
	switch fr := f.(type) {
	case *http2.MetaHeadersFrame:
		if fr.PseudoValue("status") == "200" {
			return fr.StreamID, "open", "status 200", true
		}
		return fr.StreamID, "closed", "status " + fr.PseudoValue("status"), true
	case *http2.RSTStreamFrame:
		if fr.ErrCode == http2.ErrCodeRefusedStream || fr.ErrCode == http2.ErrCodeEnhanceYourCalm {
			return fr.StreamID, "throttled", "RST_STREAM " + fr.ErrCode.String(), true
		}
		return fr.StreamID, "closed", "RST_STREAM " + fr.ErrCode.String(), true
	}
	return 0, "", "", false
}
```

---

## 3. Kết quả — ba nhánh phân biệt được và vì sao điều đó quan trọng

Client phân loại teardown là **throttled** (back-pressure, phải retry), **không**
phải **closed**. Nó vẫn map `REFUSED_STREAM` và `ENHANCE_YOUR_CALM` per-stream
thành *throttled* để tương thích các proxy khác có phát tín hiệu đó.

> Ghi chú tách nhiễu: đường circuit-breaker của Envoy (giới hạn upstream) lại trả
> `503` — **trùng dạng** với cổng đóng. Vì thế nhánh nghẽn ổn định và phân biệt
> được ở đây là **teardown kết nối**, không phải `503`.

| Đích / hành động | Tín hiệu quan sát | Nhánh |
| --- | --- | --- |
| `internal-a:80` | `:status 200` | mở |
| `internal-a:9999/81/82` | `:status 503` (refuse tức thì) | đóng |
| burst 4 > cap 2 | kết nối bị teardown, không RST/GOAWAY | nghẽn |

| Kiểm tra | PASS cần thấy | Chứng minh điều gì |
| --- | --- | --- |
| Ba nhánh đều quan sát được | mở (200), đóng (503 refuse), nghẽn (teardown) | oracle có độ phân giải 3 mức |
| Nghẽn ≠ đóng | stream mất do vượt cap **không** bị ghi là "đóng" | scan không báo dương/âm giả |
| Scan tôn trọng cap | scan thường không tự trip nghẽn | kết quả mở/đóng đáng tin |

Vì sao "nghẽn ≠ đóng" là bài học lõi: nếu scanner ghi nhầm một stream bị nghẽn
thành "đóng", nó sẽ **kết luận cổng đóng trong khi thực ra chưa biết** — sai cả
hướng. Một scanner đúng phải đọc cap từ `SETTINGS`, pipeline **trong** cap, rồi
reconnect/retry với các stream bị teardown.

---

## Bài nộp và kết luận

Nộp bảng phân loại `open`/`closed`/`throttled` cho từng đích kèm **tín hiệu quan
sát tương ứng**, và mô tả chính xác cách Envoy phản ứng khi vượt
`MAX_CONCURRENT_STREAMS` (đóng cả kết nối). Kết luận: forward proxy sai cấu hình
biến thành oracle dò cổng nội bộ; muốn kết quả đúng, scanner phải tôn trọng cap và
phân biệt nghẽn với đóng — ghi nhầm sẽ làm sai kết quả dò.

## Kết quả âm

Nếu không kích được nhánh nghẽn (ví dụ proxy khác chỉ RST per-stream), ghi **kết
quả âm** cho nhánh đó và mô tả tín hiệu thực tế quan sát được. Không nới
`MAX_CONCURRENT_STREAMS` để né việc trình diễn — làm vậy là che mất chính hiện
tượng cần chứng minh.
