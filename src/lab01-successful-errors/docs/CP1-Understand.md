# CP1 — Hiểu: Blind SSTI và vì sao "lỗi" trở thành kênh rò

> Lab: `lab01-successful-errors` · Site mục tiêu: MangaVerse (`http://localhost:5000`)
> Bloom: Hiểu (Understand) · Thời lượng: 30–45 phút · Công cụ: DevTools của trình duyệt
> Cần trước: — (bắt đầu từ đây) · Tiếp theo: `CP2-Apply.md`
> An toàn: Lab chỉ chạy trên `localhost` trong Docker. Flag là giả. Mọi kỹ thuật ở đây chỉ dùng trong phạm vi lab này.

---

## Mục tiêu

CP1 là bước hiểu mô hình đe dọa — chưa khai thác, chưa lấy flag. Hết CP1, bạn phải tự trả lời được hai câu, bằng lời của mình:

1. Nhìn vào đâu để biết một ô nhập liệu đang thực thi input như template, chứ không chỉ hiển thị nó?
2. Khi site "câm" (không in kết quả cho attacker), tại sao lỗi lại trở thành kênh rò dữ liệu duy nhất?

Phần "gõ payload cho ra flag" nằm ở CP2. Cái CP1 cần mang về là lối tư duy: quan sát → đặt giả thuyết → ép hệ thống trả lời. Tiêu chí đạt: giải thích đúng vì sao render thành công bị nuốt (blind), và vì sao `str(e)` biến kênh báo lỗi thành kênh rò dữ liệu. Hiểu cơ chế quan trọng hơn thuộc payload.

Cả bài giữ một nhịp: dự đoán → thử → giải thích. Mỗi bước, hãy tự đoán server trả gì trước khi đọc đáp án.

---

## Chuẩn bị

```bash
cd lab/lab01-successful-errors
./script.sh up          # victim chạy ở http://localhost:5000/
```

Mở trình duyệt vào `http://localhost:5000/`. Bạn thấy một lưới truyện tranh với một ô search. Trông vô hại — đó chính là cái bẫy.

---

## Câu hỏi 1 — Ô search này chỉ tìm kiếm, hay nó chạy code?

Trước khi đụng tới công cụ nào, hãy làm thí nghiệm rẻ nhất: so sánh hai lần gõ. Mở DevTools → tab Network (`F12`), rồi:

- Lần 1: gõ `hello` vào ô search.
- Lần 2: gõ `{{ 7*7 }}` vào ô search.

> Dự đoán trước khi thử. Nếu ô search chỉ tìm kiếm thuần túy, cả hai lần server đều xử lý như chữ: `hello` và `{{ 7*7 }}` không khác gì nhau, cùng trả "không tìm thấy". Nếu kết quả khác nhau, tức là `{{ 7*7 }}` được đối xử đặc biệt — dấu hiệu đầu tiên của template injection.

Thực tế cả hai request đều trả `200`. Nhìn thì giống nhau — và đó chính là vấn đề của bài này. Muốn có bằng chứng dứt khoát rằng code đang chạy, ta phải ép nó vấp. Đổi payload sang một biểu thức chắc chắn gây lỗi nếu bị đem đi tính toán:

- Lần 3: gõ `{{ 7/'7' }}`.

> Dự đoán trước khi thử. `7/'7'` là "lấy số 7 chia cho chữ '7'". Nếu server coi đây là chữ, nó lưu bình thường → `200`. Nếu server tính biểu thức này, Python sẽ nổ vì không chia số cho chuỗi được.

Request trả về `500`. Mở tab Response/Preview, ta thấy:

```
unsupported operand type(s) for /: 'int' and 'str'
```

Cùng một ô: chữ thường thì yên, còn biểu thức template thì làm server nổ đúng kiểu một phép chia sai. Server không lưu chuỗi input — nó đưa chuỗi đi tính.

Chốt Câu hỏi 1: input đang bị thực thi như một template, không phải lưu như dữ liệu. Đây là Server-Side Template Injection (SSTI).

---

## Câu hỏi 2 — Payload "đúng" cho `200`, payload "sai" cho `500`. Kênh rò ở đâu?

Thử lại `{{ 7*'7' }}` (dấu nhân, không phải chia):

> Dự đoán trước khi thử. Trong Python, `7 * '7'` hợp lệ — nó lặp chuỗi ra `'7777777'`. Vậy biểu thức tính thành công. Câu hỏi là: ta có thấy `7777777` không?

Kết quả: `200`, và không thấy `7777777` đâu cả. Server nhận kết quả rồi nuốt luôn, không in ra. Đây chính là định nghĩa của Blind SSTI:

- Payload hợp lệ → tính đúng → server nuốt output → ta chỉ thấy `200` kèm một thông báo chung, không có `7777777`.
- Payload gây lỗi → Python ném exception → và ở app này, exception bị nhét thẳng vào response.

Nhìn code của victim (`victim/app.py`) để hiểu vì sao:

```python
try:
    return render_template_string(content)        # (1) chạy input như template
except Exception as e:
    return f'<pre>Error: {str(e)}</pre>', 500      # (2) in nguyên exception ra body
```

Dòng (1) là nguồn của lỗ hổng: `render_template_string` biến chuỗi từ ô search thành template Jinja2 và thực thi. Dòng (2) mới là thứ biến lỗ hổng "mù" thành "nhìn thấy được": `str(e)` bê nội dung của exception — thường chứa dữ liệu gây lỗi — nhét vào body trả về.

Với attacker, `200` là im lặng — không biết gì; `500` là tiếng nói. Đây là nghịch lý cốt lõi của kỹ thuật "successful errors": ta không cần server trả kết quả cho ta, ta chỉ cần server báo lỗi và làm cho thông báo lỗi đó chứa đúng thứ ta muốn đọc. Nói cách khác, ta biến kênh báo lỗi (vốn để lập trình viên debug) thành kênh exfiltrate dữ liệu. Một câu để ghi nhớ cho cả lab: không đọc được output thì ép lỗi, và bắt lỗi phải mang dữ liệu ra.

Chốt Câu hỏi 2: vì render thành công bị nuốt (blind), kênh rò duy nhất là thông báo lỗi. `render_template_string(content)` là nguồn SSTI; `str(e)` trong nhánh lỗi là khoảng hở biến blind thành đọc được.

---

## Chốt CP1 → mở CP2

Ta đã hiểu hai điều kiện tiên quyết khiến bài này khai thác được:

1. Input bị thực thi như template (`render_template_string`) → SSTI.
2. Lỗi bị phun ra client (`str(e)`) → blind trở thành đọc được.

Nhưng ta vẫn chưa biết chính xác engine nào đang chạy, chưa dựng được đường đi tới `os`, chưa lấy flag. Đó là việc của CP2: fingerprint engine bằng chữ ký lỗi, leo object tới `os`, rồi dùng `[].index()` ép output lệnh vào chính thông báo lỗi.

Tiếp theo: `CP2-Apply.md`.

---

## Câu hỏi thảo luận (CP1)

1. Vì sao kỹ thuật "successful errors" hoạt động dù server không hề render kết quả cho attacker? (Gợi ý: phân biệt kênh output và kênh lỗi.)
2. Nếu ta là người phòng thủ và chỉ được nhìn Burp/log history, tín hiệu nào tố cáo một SSTI ẩn? (Gợi ý: tên endpoint, tỷ lệ `500` bất thường trên một tham số cụ thể.)
3. Nếu app tắt việc in `str(e)` ra body — chỉ trả `500` trống — thì kênh rò biến mất chưa? Còn cách nào khác để "nhìn thấy" blind SSTI không? (Gợi ý: thời gian phản hồi — xem phần Bonus latency ở `guide.md`.)
