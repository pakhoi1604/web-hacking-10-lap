# CP1 — Một kết nối, nhiều stream (multiplexing)

## Mục tiêu

Chứng minh client mở **một** kết nối h2c tới proxy và phát nhiều tunnel `CONNECT`
song song trên đó, rồi đọc packet capture để thấy các stream `CONNECT` cùng nằm
trong một luồng TCP. Đặt cạnh đối chứng HTTP/1.

CP1 chỉ dùng chế độ `scan`; không gửi DATA, không cần lấy flag (đó là CP2).

## Chuẩn bị

```bash
cd lab/lab09-http2-connect
./script.sh up
docker compose ps            # chờ proxy = healthy
docker compose restart observer   # reset capture.pcap cho riêng CP1
```

## Bước 1 — Phát nhiều CONNECT trên một kết nối

```bash
docker compose exec attacker client -mode scan
```

Output mong đợi (đích lấy từ `attacker/targets.txt`):

```text
# connected h2c to proxy:10000 ; server MAX_CONCURRENT_STREAMS=2
internal-a:80          open       status 200
internal-a:9999        closed     status 503
internal-a:81          closed     status 503
internal-a:82          closed     status 503
```

Client `Dial` **một lần** duy nhất (`net.DialTimeout` trong `attacker/h2client.go`),
gửi HTTP/2 preface + `SETTINGS`, đọc `SETTINGS` của proxy để lấy
`MAX_CONCURRENT_STREAMS`, rồi phát các `CONNECT` trên stream-id lẻ tăng dần.

## Bước 2 — Đọc capture bằng Wireshark

Dừng observer để flush pcap rồi mở file:

```bash
docker compose stop observer
```

Mở `capture/capture.pcap` bằng Wireshark → chuột phải một gói → **Decode As…** →
cổng **10000** → **HTTP2**. Không có bước này, pcap chỉ hiện TCP thô và CP1 trông
như rỗng dù dữ liệu đúng.

Kết quả cần thấy: **một** `tcp.stream` chứa nhiều `HEADERS` với
`:method = CONNECT` trên các stream-id 1, 3, 5, 7.

Nếu có `tshark`, xác minh nhanh không cần GUI:

```bash
tshark -r capture/capture.pcap -d 'tcp.port==10000,http2' \
  -Y 'http2.headers.method=="CONNECT"' \
  -T fields -e tcp.stream -e http2.streamid -e http2.headers.authority
```

Mong đợi: cùng một giá trị `tcp.stream` cho tất cả, các `http2.streamid` = 1,3,5,7.

| Kiểm tra | PASS cần thấy |
| --- | --- |
| Số luồng TCP mang CONNECT | đúng **1** |
| Số CONNECT stream trong luồng đó | ≥ 2 (ở đây 4: id 1,3,5,7) |
| Stream-id | lẻ, tăng dần |

## Bước 3 — Đối chứng HTTP/1

Neo novelty bằng contrast: một forward proxy HTTP/1 cần **một TCP cho mỗi
tunnel**. Hai tunnel HTTP/1 = 2 luồng TCP; hai tunnel HTTP/2 = 1 luồng TCP với 2
stream. HTTP/2 gộp N tunnel lên một kết nối → khó giám sát theo từng tunnel hơn.

Minh hoạ khái niệm với một proxy HTTP/1 kinh điển (chạy hai lần → hai luồng TCP):

```bash
curl -p -x http://PROXY:PORT https://TARGET
```

Trong lab này chỉ cần nêu contrast; proxy lab là h2c thuần nên phần H1 là đối
chứng khái niệm, không bắt buộc dựng thêm dịch vụ.

## Kiểm tra frame (tuỳ chọn)

Xem mọi HTTP/2 frame client đọc được:

```bash
docker compose exec -e LAB09_DEBUG=1 attacker client -mode scan
```

## Bài nộp và kết luận

Nộp `capture.pcap` (hoặc ảnh Wireshark sau Decode As → HTTP2), danh sách
stream-id CONNECT trong cùng một `tcp.stream`, và một câu kết luận: nhiều tunnel
`CONNECT` được multiplex trên **một** kết nối TCP — đây là điểm khác biệt của
HTTP/2 so với HTTP/1, không phải nhiều kết nối riêng lẻ.
