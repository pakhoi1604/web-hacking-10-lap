# CP2 — Áp dụng: dựng redirect-host timing choreography

> Lab: `lab08-xss-leak-redireacts` · Runtime: `attacker/server.js` + `attacker/public/poc.html`
> Bloom: Áp dụng (Apply) · Thời lượng: 60–90 phút · Công cụ: browser container, DevTools, source attacker do bạn viết
> Cần trước: [CP1-Understand.md](CP1-Understand.md) · Tiếp theo: [CP3-Analyze.md](CP3-Analyze.md)
> An toàn: Chỉ dùng local `.test` origins trong Docker. Không dùng kỹ thuật này ngoài môi trường được ủy quyền.

---

## Mục tiêu

CP2 là bước **làm đúng choreography cố định**. Bạn tự dựng attacker để tạo áp
lực connection pool, mở victim navigation, đo comparator frame, rồi áp dụng
classifier đã cố định `result > 500`.

Checkpoint này không yêu cầu bạn tìm tham số tốt hơn. Không đổi holder count,
hostname ordering, wait sequence hoặc threshold sau khi đã thấy timing.

`attacker/public/poc.html` trong repo là reference implementation. Khi làm bài,
chỉ dùng reference sau khi bạn đã tự viết hoặc khi instructor cho phép so sánh.

## Contract phải giữ nguyên

Attacker implementation phải giữ các giá trị sau:

```text
SOCKETLIMIT = 255
holders: sleep0.attacker.test ... sleep254.attacker.test
long holder path: /360
server hold: 360 seconds
blocker: sleep1234.attacker.test
victim navigation: http://auth.victim.test/login
comparator: http://ajjjjjjj.attacker.test/ajjjjjjj
low clock: http://00000000000000000000.attacker.test/ssleep/500
wait sequence: 20/100/20/100/100/500 ms
classifier: result > 500
```

Browser-side code phải dùng cache busting cho request đo và cleanup request
bằng `AbortController` khi release/re-block connection pressure.

## Quy trình áp dụng

1. Viết attacker server có endpoint giữ kết nối lâu: mỗi holder
   `sleep0.attacker.test` đến `sleep254.attacker.test` gọi path `/360` và server
   giữ request trong 360 giây.
2. Từ browser page của attacker, tạo đúng `SOCKETLIMIT = 255` holder request để
   làm đầy connection pool.
3. Tạo blocker request tới `sleep1234.attacker.test`, rồi chuẩn bị victim
   top-level navigation tới `http://auth.victim.test/login`.
4. Thực hiện ba cặp release/re-block quanh victim, comparator và low clock:

   ```text
   release blocker -> wait 20 ms  -> victim navigation
   wait 100 ms     -> re-block
   wait 20 ms      -> comparator frame navigation
   wait 100 ms     -> re-block
   low-clock frame navigation to /ssleep/500
   wait 100 ms     -> re-block
   wait 500 ms     -> cleanup
   ```

5. Đo thời gian comparator frame hoàn tất với
   `ajjjjjjj.attacker.test/ajjjjjjj`.
6. So sánh với low clock
   `00000000000000000000.attacker.test/ssleep/500`.
7. Ghi kết quả bằng branch cố định `result > 500`. Đây là classifier của lab,
   không phải giá trị bạn chọn sau khi nhìn dữ liệu.

## Không được dùng oracle nào khác

Attacker code, báo cáo và screenshot CP2 không được dựa vào:

- victim cookie, body, header, DOM hoặc `Location`;
- server log, DNS log, debug endpoint, observer log hoặc server-side verdict;
- role input trên attacker page hoặc đáp án kỳ vọng hard-code;
- retry-based classifier;
- tuned threshold, tuned holder count, tuned hostname ordering hoặc tuned waits.

Nếu một trial chỉ hoàn tất gần holder expiry 360 giây, ghi là
**inconclusive**. Không biến trial đó thành evidence cho nhánh `result > 500`.

## Bài nộp

Nộp:

1. Source `attacker/server.js` và `attacker/public/poc.html` do bạn viết.
2. Raw timing ít nhất một lượt `user` và một lượt `admin`, giữ nguyên classifier
   `result > 500`.
3. Log hoặc bảng ghi rõ trial nào thành công, trial nào outlier hoặc
   inconclusive.
4. Giải thích ngắn: browser-observable event nào được đo, và vì sao đó vẫn chỉ
   là inference chứ không phải direct read.

## Tiêu chí PASS

- Choreography dùng đúng 255 holders, `/360`, blocker `sleep1234`, comparator
  `ajjjjjjj`, low clock `/ssleep/500`, và waits `20/100/20/100/100/500`.
- Có cache busting và `AbortController` cleanup.
- Không có forbidden oracle hoặc role input trong attacker.
- Không retune threshold; mọi kết luận đều đi qua `result > 500`.

## Câu hỏi thảo luận

1. Vì sao low-clock hostname phải nhỏ hơn mọi candidate theo thứ tự từ điển?
2. Nếu tăng holder count sau khi thấy dữ liệu, vì sao kết quả đó không còn là
   bằng chứng hợp lệ?
3. Vì sao frame navigation đủ để đo side effect mà không cần đọc response
   victim?
