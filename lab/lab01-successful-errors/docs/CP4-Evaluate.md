# CP4 — Đánh giá: vá tận gốc & chứng minh đã vá

> Lab: `lab01-successful-errors` · Bản vá: `defense/app.py` (giữ nguyên UI MangaVerse)
> Bloom: Đánh giá (Evaluate) · Thời lượng: 40–60 phút · Công cụ: Burp Repeater (hoặc `curl`) + `./script.sh`
> Cần trước: `CP3-Analyze.md` — và còn giữ request rò `FLAG{SSTI_BASIC...}` trên `/render` (đọc `flag_task2`) từ CP2 trong Repeater, vì bằng chứng đối chứng ở đây dựa trên chính request đó.
> An toàn: Lab chỉ chạy trên `localhost` trong Docker. Flag là giả.
> *(Phần differential không phụ thuộc giá trị cờ cụ thể — chỉ cần victim rò, defense im.)*

---

## Nhắc lại: ta đang vá cái gì?

Trước khi vá, phải gọi tên rõ ba điều kiện đã khiến CP2 + CP3 khai thác được. Bản vá sẽ nhắm vào từng cái:

1. Input bị thực thi như template. `render_template_string(content)` coi chính chuỗi người dùng *là* template Jinja2 → mọi `{{...}}` được đánh giá (SSTI).
2. Lỗi bị phun ra client. `return f'<pre>Error: {str(e)}</pre>', 500` biến exception thành kênh rò — đây là thứ khiến "blind" trở thành "đọc được" (oracle `[].index(<data>)` nhét dữ liệu vào `ValueError`).
3. Blacklist lọc kiểu liệt kê. Bộ lọc quét chuỗi thô nên bị né bằng hex + tuồn tham số (CP3).

Hết phần này, bạn phải tự trả lời được hai câu:

1. Mỗi thay đổi trong bản vá đóng đúng mắt xích nào trong ba điều kiện trên?
2. Vì sao bằng chứng differential (cùng request: victim rò / defense im) thuyết phục hơn việc đọc code?

---

## Câu hỏi 1 — Vá thế nào cho đúng gốc (không phải thêm từ vào blacklist)?

Bản vá nằm ở `defense/app.py`, giữ nguyên giao diện MangaVerse, chỉ đổi cách xử lý input. Có ba lớp — hãy hiểu mỗi lớp đóng mắt xích nào.

### Lớp 1 — Không render input như template (đóng gốc SSTI)

```python
# victim  — LỖ HỔNG
result = render_template_string(content)   # coi CHÍNH chuỗi user LÀ template → thực thi {{...}}

# defense — ĐÃ VÁ
return render_template('render.html', content=content)   # content là DỮ LIỆU chèn vào template tĩnh
```

> Vì sao đây là fix gốc rễ? `render_template_string(content)` biến chuỗi người dùng *thành* template. `render_template('render.html', content=content)` nạp một template tĩnh có sẵn trong file; `content` chỉ là biến được chèn vào và tự động escape. Không còn chỗ nào để `{{...}}` của attacker được đánh giá. Lớp này đóng SSTI cho cả `/render` (CP2) lẫn `/safe-render` (CP3) cùng lúc → cắt điều kiện 1.

### Lớp 2 — Không phun exception ra response (đóng kênh lỗi)

```python
# victim  — LỖ HỔNG
except Exception as e:
    return f'<pre>Error: {str(e)}</pre>', 500    # str(e) đẩy dữ liệu ra client

# defense — ĐÃ VÁ
except Exception as e:
    logger.error('render error | ip=%s | content=%r | err=%s',
                 request.remote_addr, content, str(e))   # chi tiết vào LOG nội bộ
    return '<pre>500 Internal Server Error</pre>', 500    # client chỉ thấy lỗi chung chung
```

> Vì sao cần lớp này khi đã có lớp 1? Vì phòng thủ theo tầng. Oracle CP2/CP3 chỉ rò được nhờ `str(e)` in nguyên `ValueError: '<data>' is not in list` vào body. Đẩy chi tiết vào log, trả 500 chung chung, thì dù còn sót một lỗ SSTI nào khác, kênh "successful errors" cũng đã tắt — attacker gây được lỗi nhưng lỗi không mang dữ liệu ra nữa → cắt điều kiện 2.

### Lớp 3 — Bỏ blacklist, tắt debug

```python
# victim  — LỖ HỔNG
blacklist = ['_', 'os', 'system', ...]
if any(b in content.lower() for b in blacklist): return '...', 403
app.run(..., debug=True)      # lộ traceback Werkzeug

# defense — ĐÃ VÁ
return render_template('safe_render.html', content=content)   # xử lý như dữ liệu, KHÔNG blacklist
app.run(..., port=5001, debug=False)                          # không lộ traceback
```

> Đây là chỗ dễ hiểu lầm nhất — đọc kỹ. Lớp 3 không phải "đổi blacklist thành whitelist từ khóa". Whitelist *từ khóa cho phép* vẫn là trò liệt kê vô vọng y hệt blacklist, chỉ đảo chiều. Thứ thật sự cứu ta là xóa hẳn bề mặt thực thi: một khi lớp 1 đã coi input là *dữ liệu* chứ không phải *template*, thì chẳng còn từ khóa nguy hiểm nào để mà lọc — nên blacklist trở nên thừa và bị bỏ đi. `debug=False` chỉ là dọn nốt: chặn traceback Werkzeug phòng khi có lỗi khác.
>
> Bài học mang về: đừng đi tìm "danh sách từ cấm hoàn hảo". Hãy hỏi "tại sao input của user lại được đem đi thực thi ngay từ đầu?" rồi cắt đúng chỗ đó.

### Mỗi lớp đóng mắt xích nào

| Lớp vá | Mắt xích bị cắt |
| --- | --- |
| Lớp 1 · `render_template` | `content` thành dữ liệu → triệt tiêu SSTI (điều kiện 1, CP2 + CP3) |
| Lớp 2 · lỗi chung chung + log | Đóng kênh lỗi → oracle `ValueError` không nhét được gì ra (điều kiện 2) |
| Lớp 3 · bỏ blacklist + `debug=False` | Loại bộ lọc luôn-bị-né; không lộ traceback (điều kiện 3) |

> Vì sao fix nguồn (lớp 1 + 2) mới là chính: thử bỏ hẳn lớp 3 đi — chỉ cần "không render template" cộng "lỗi chung chung" là chuỗi khai thác đã chết, dù blacklist không còn. Ba lớp cộng lại là phòng thủ theo tầng, nhưng trọng tâm là cắt gốc, không phải vá mép.

> Kết luận Câu hỏi 1: bản vá không chạy theo trò "cấm thêm từ". Nó xóa hai điều kiện tiên quyết — *input bị thực thi* và *lỗi bị phun ra* — nên cùng payload CP2/CP3 trở nên vô hại.

---

## Câu hỏi 2 — Chứng minh đã vá: cùng một request, hai kết quả

Điểm mấu chốt về mặt phương pháp: "đọc code thấy đã sửa" không phải là bằng chứng. Bằng chứng thuyết phục là differential — lấy *đúng request đã rò ở victim* gửi sang bản vá và cho thấy nó không còn rò.

Ta dùng request SSTI `/render` của CP2 (đọc `flag_task2`) làm mũi tấn công đối chứng — đây cũng chính là mũi mà cổng hồi quy tự động kiểm (`errorLeaked` = ssti + rce).

Victim (`:5000`) và defense (`:5001`) dùng chung compose project nên không chạy đồng thời — dựng `secure` sẽ hạ `:5000`. Vì vậy làm nối tiếp:

```bash
# 1) Trên victim (:5000): Send lại request /render SSTI trong Repeater → 500 RÒ FLAG{SSTI_BASIC...}
./script.sh secure         # 2) dựng bản vá → http://localhost:5001/  (:5000 lúc này tắt)
```

Trong Repeater, lấy đúng request đó (`/render?content={{ [].index(config.__class__.__init__.__globals__['os'].popen('cat /app/secret/flag_task2.txt').read()) }}`), đổi Host/cổng sang `localhost:5001` → Send:

- `:5000` (victim) → `500`, body chứa `FLAG{SSTI_BASIC...}` → rò.
- `:5001` (defense) → `200` (nội dung đã escape) hoặc `500` chung chung → không có flag → chặn.

> Đối chứng phụ (tùy chọn): gửi lại cả request bypass `/safe-render` của CP3 sang `:5001` — cũng im. Cùng một kết luận qua bề mặt có lọc, củng cố rằng lớp 1 đóng SSTI cho *cả hai* route.

> Cẩn thận — đây là chỗ Hội đồng dễ chọc. Khi đổi cổng, bạn đã thay đổi *nhiều hơn* một biến: không chỉ code khác, mà cả cổng, có thể cả cấu hình. Người hoài nghi sẽ hỏi: *"biết đâu `:5001` im vì lý do môi trường, chứ không phải nhờ bản vá?"* Để bằng chứng chặt chẽ, hãy nói rõ trong báo cáo rằng hai build chỉ khác nhau ở mã ứng dụng — cùng base image, cùng dữ liệu mẫu, chỉ `app.py` đổi. Có vậy mới quy được sự khác biệt hành vi về đúng nguyên nhân là bản vá, đúng tinh thần "phân biệt vá gốc với che triệu chứng".

Muốn xem tự động, không cần thao tác Burp tay:

```bash
./script.sh run-secure   # evidence/secure/summary.json: mọi verdict = false (không rò)
./script.sh regress      # dựng cả hai tuần tự, assert: victim rò + defense chặn → pass:true
./script.sh check        # node --test: detector + assert tĩnh
```

> Vì sao `regress` mạnh hơn cả hai lần Send tay: nó khẳng định đồng thời hai vế — "bản lỗi *phải* rò" và "bản vá *phải* im". Nếu ai đó sau này vô tình thêm lại `str(e)` hoặc `render_template_string`, vế "defense chặn" sẽ gãy và gate báo đỏ. Đây là lưới an toàn chống hồi quy.

> Kết luận Câu hỏi 2: differential biến "tôi tin là đã vá" thành "cùng một mũi tấn công, victim thủng còn defense đỡ được" — quan sát được, lặp lại được, và tự động hóa được.

---

## Bài nộp (CP4)

Nộp đủ hai bằng chứng:

1. Ảnh differential — cùng request SSTI `/render` của CP2 (đọc `flag_task2`), gửi `:5000` (rò `FLAG{SSTI_BASIC...}`) so với `:5001` (không rò).
2. Output `./script.sh regress` hiển thị `pass: true`.

Kèm đoạn giải thích "tại sao" (4–5 câu): bản vá đóng lỗ *tại nguồn* (render dữ liệu thay vì template, lỗi chung chung) nên cùng payload trở nên vô hại; mỗi lớp cắt đúng một điều kiện trong ba điều kiện đã nêu; và khi báo cáo differential, nêu rõ hai build chỉ khác ở mã.

> Tiêu chí chấm: một bài chỉ "đọc diff thấy đã sửa" mà không có bằng chứng differential + không ánh xạ mỗi lớp vá ↔ mỗi mắt xích thì chưa đạt. Chứng minh quan trọng hơn mô tả.

---

## Câu hỏi thảo luận (CP4)

1. Trả lỗi chung chung + ghi log nội bộ đánh đổi điều gì về khả năng debug của lập trình viên? Làm sao dung hòa (gợi ý: request-id tương quan giữa client và log)?
2. Regression gate ngăn được kiểu hồi quy nào nếu ai đó *vô tình* thêm lại `str(e)` hay `render_template_string`? Gate sẽ đỏ ở vế nào — "victim rò" hay "defense chặn"?
3. Nếu chỉ áp Lớp 2 (lỗi chung chung) mà quên Lớp 1 (vẫn render template), hệ còn khai thác được không? Attacker mất/được gì? (gợi ý: còn kênh timing / side-channel nào không?)

---

## Phụ lục A — Cheat-sheet tra cứu nhanh

### A.1 — Ba lớp vá và mắt xích bị cắt

| Lớp | Thay đổi | Cắt mắt xích |
| --- | --- | --- |
| 1 | `render_template_string` → `render_template` | input thành dữ liệu → hết SSTI (đk 1) |
| 2 | `str(e)` ra body → log + `500` chung chung | hết kênh lỗi → oracle vô dụng (đk 2) |
| 3 | bỏ blacklist, `debug=False` | hết trò lọc-bị-né, hết traceback (đk 3) |

### A.2 — Lệnh kiểm chứng

| Lệnh | Ý nghĩa |
| --- | --- |
| `./script.sh run` | victim → `errorLeaked: true` (đã rò) |
| `./script.sh secure` | dựng bản vá `:5001` (hạ `:5000`) |
| `./script.sh run-secure` | defense → mọi verdict `false` (không rò) |
| `./script.sh regress` | assert victim-rò và defense-chặn → `pass: true` |
| `./script.sh check` | unit test: detector + assert tĩnh |
