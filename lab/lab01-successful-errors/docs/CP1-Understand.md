# CP1 — Hiểu: Blind SSTI và vì sao "lỗi" trở thành kênh rò

> Lab: `lab01-successful-errors` · Site mục tiêu: MangaVerse (`http://localhost:5000`)
> Bloom: Hiểu (Understand) · Thời lượng: 30–45 phút · Công cụ: DevTools của trình duyệt
> Cần trước: — (bắt đầu từ đây) · Tiếp theo: `CP2-Apply.md`
> An toàn: Lab chỉ chạy trên `localhost` trong Docker. Flag là giả. Mọi kỹ thuật ở đây chỉ được dùng trong phạm vi lab này.

---

## Đọc trước khi làm: CP1 chốt điều gì?

CP1 là bước hiểu mô hình đe dọa — chưa khai thác, chưa lấy flag. Hết CP1, ta phải tự trả lời được hai câu, bằng lời của mình:

1. Nhìn vào đâu để biết một ô nhập liệu đang thực thi input như template, chứ không chỉ hiển thị nó?
2. Khi site "câm" (không in kết quả ra cho attacker), tại sao lỗi lại trở thành kênh rò dữ liệu duy nhất?

Đây không phải bài "gõ payload cho ra flag" — phần đó nằm ở CP2 (Vận dụng). Cái CP1 cần mang về là lối tư duy: quan sát → đặt giả thuyết → ép hệ thống trả lời.

> Tiêu chí đạt CP1: giải thích đúng *vì sao render thành công bị nuốt (blind)* và *vì sao `str(e)` biến kênh báo lỗi thành kênh rò dữ liệu*. Hiểu cơ chế quan trọng hơn thuộc payload.

---

## Phần 0 — Dựng lab

```bash
cd lab/lab01-successful-errors
./script.sh up          # victim chạy ở http://localhost:5000/
```

Mở trình duyệt vào `http://localhost:5000/`. Ta sẽ thấy một lưới truyện tranh với một ô search. Trông vô hại. Đó chính là cái bẫy.

---

## Câu hỏi 1 — Ô search này chỉ *tìm kiếm*, hay nó *chạy code*?

Trước khi đụng tới công cụ nào, hãy làm một thí nghiệm rẻ tiền nhất: so sánh hai lần gõ.

Mở DevTools → tab Network (phím `F12`), rồi:

- Lần 1: gõ `hello` vào ô search.
- Lần 2: gõ `{{ 7*7 }}` vào ô search.

> Dừng lại — Dự đoán?
> Nếu ô search chỉ tìm kiếm thuần túy, thì cả hai lần server đều nên xử lý như *chữ*: `hello` và `{{ 7*7 }}` chẳng khác gì nhau, cùng trả về "không tìm thấy". Nếu kết quả khác nhau, tức là chuỗi `{{ 7*7 }}` được đối xử đặc biệt — dấu hiệu đầu tiên của template injection.

Điều thực sự xảy ra: cả hai request đều trả về `200`. Nhìn thì có vẻ giống nhau. Nhưng đó chính là vấn đề của bài này — muốn moi ra bằng chứng dứt khoát rằng code *đang chạy*, ta phải ép nó vấp.

Hãy đổi payload sang một biểu thức chắc chắn gây lỗi nếu bị đưa đi tính toán:

- Lần 3: gõ `{{ 7/'7' }}`.

> Dự đoán
> `7/'7'` là "lấy số 7 chia cho chữ '7'". Nếu server coi đây là *chữ*, nó lưu lại bình thường → `200`. Nếu server *tính toán* biểu thức này, Python sẽ nổ vì không chia số cho chuỗi được.

Kết quả: request trả về `500`. Mở tab Response/Preview, ta thấy dòng lỗi:

```
unsupported operand type(s) for /: 'int' and 'str'
```

Cùng một ô nhập liệu: chữ thường thì yên, còn biểu thức template thì làm server *nổ đúng kiểu một phép chia bị sai*. Server không lưu chuỗi input — nó đưa chuỗi đi tính. Vậy là:

> Kết luận Câu hỏi 1: input đang bị thực thi như một template, không phải lưu như dữ liệu. Đây là Server-Side Template Injection (SSTI).

---

## Câu hỏi 2 — Payload "đúng" cho `200`, payload "sai" cho `500`. Kênh rò nằm ở đâu?

Thử lại `{{ 7*'7' }}` (dấu nhân, không phải chia):

> Dự đoán
> Trong Python, `7 * '7'` là hợp lệ — nó lặp chuỗi ra `'7777777'`. Vậy biểu thức này tính thành công. Câu hỏi là: ta có *thấy* kết quả `7777777` không?

Kết quả: `200`, và... không thấy `7777777` đâu cả. Server nhận kết quả rồi nuốt luôn, không in ra.

Đây chính là định nghĩa của Blind SSTI (SSTI mù):

- Payload hợp lệ → tính đúng → server nuốt output → ta chỉ thấy `200` kèm một thông báo chung, không có `7777777`.
- Payload gây lỗi → Python ném exception → và ở app này, exception bị *nhét thẳng vào response*.

Hãy nhìn đoạn code của victim (mở `victim/app.py`) để hiểu vì sao:

```python
try:
    return render_template_string(content)        # (1) chạy input như template
except Exception as e:
    return f'<pre>Error: {str(e)}</pre>', 500      # (2) in nguyên exception ra body
```

Dòng `(1)` là nguồn của lỗ hổng: `render_template_string` biến chuỗi từ ô search thành template Jinja2 và thực thi. Dòng `(2)` mới là thứ biến lỗ hổng "mù" thành "nhìn thấy được": `str(e)` bê nội dung của exception — thường chứa dữ liệu gây lỗi — nhét vào body trả về.

> Vì sao chuyện này quan trọng?
> Với một attacker, `200` là *im lặng* — không biết gì. `500` là *tiếng nói*. Nghịch lý cốt lõi của kỹ thuật "successful errors": ta không cần server trả kết quả cho ta; ta chỉ cần server báo lỗi, và làm cho thông báo lỗi đó chứa đúng thứ ta muốn đọc. Nói cách khác, ta biến kênh báo lỗi (vốn để lập trình viên debug) thành kênh exfiltrate dữ liệu.
>
> Ghi nhớ câu này, nó là linh hồn của cả lab: "Không đọc được output? Vậy thì ép lỗi, và bắt lỗi phải mang dữ liệu ra."

> Kết luận Câu hỏi 2: vì render thành công bị nuốt (blind), kênh rò duy nhất là thông báo lỗi. `render_template_string(content)` là *nguồn* SSTI; `str(e)` trong nhánh lỗi là khoảng hở logic biến blind thành đọc được.

---

## Chốt CP1 → mở CP2

Ta đã hiểu hai điều kiện tiên quyết khiến bài này khai thác được:

1. Input bị thực thi như template (`render_template_string`) → SSTI.
2. Lỗi bị phun ra client (`str(e)`) → blind trở thành đọc được.

Nhưng ta vẫn chưa biết *chính xác* engine nào đang chạy, chưa dựng được đường đi tới `os`, chưa lấy flag. Đó là việc của CP2 — Vận dụng: fingerprint engine bằng chữ ký lỗi, leo object tới `os`, rồi dùng `[].index()` ép output lệnh vào chính thông báo lỗi.

> Tiếp theo: `CP2-Apply.md`.

---

## Câu hỏi thảo luận (CP1)

1. Vì sao kỹ thuật "successful errors" hoạt động dù server không hề render kết quả cho attacker? (Gợi ý: phân biệt "kênh output" và "kênh lỗi".)
2. Nếu ta là người phòng thủ và chỉ được nhìn Burp/log history, tín hiệu nào tố cáo một SSTI ẩn? (Gợi ý: tên endpoint, tỷ lệ `500` bất thường trên một tham số cụ thể.)
3. Nếu app tắt việc in `str(e)` ra body — chỉ trả `500` trống — thì kênh rò biến mất chưa? Còn cách nào khác để "nhìn thấy" blind SSTI không? (Gợi ý: thời gian phản hồi — xem phần Bonus latency ở `guide.md`.)
