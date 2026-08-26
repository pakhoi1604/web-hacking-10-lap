# CP3 — Phân tích: evidence timing và giới hạn của oracle

> Lab: `lab08-xss-leak-redireacts` · Đối tượng phân tích: dữ liệu timing CP2 + source attacker/victim
> Bloom: Phân tích (Analyze) · Thời lượng: 45–60 phút · Công cụ: DevTools, raw timing table, đọc code; không viết runtime mới
> Cần trước: [CP2-Apply.md](CP2-Apply.md) · Tiếp theo: [CP4-Evaluate.md](CP4-Evaluate.md)
> An toàn: CP3 chỉ phân tích bằng chứng trong lab cục bộ. Không thêm capability tấn công mới.

---

## Mục tiêu

CP2 trả lời “chạy như thế nào”. CP3 trả lời “bằng chứng đó mạnh đến đâu, và nó
gãy ở đâu”. Bạn tách dữ liệu timing thành các nhóm, so với ground truth do
người học biết khi đăng nhập bằng toy account, rồi đánh giá lỗi và giới hạn.

Không sửa `attacker/`, `victim/`, `defense/`, Compose hoặc DNS trong CP3. Không
chọn threshold mới hoặc retune holder count, hostname ordering hay waits.
Classifier vẫn là `result > 500`; thống kê chỉ dùng để mô tả độ tách phân phối
và lỗi quanh classifier cố định đó.

## Dữ liệu cần thu

Chạy choreography CP2 nhiều lần trong điều kiện vulnerable. Với mỗi role toy,
thu ít nhất 20 mẫu:

```text
role_ground_truth, trial_id, comparator_ms, classifier_result, label, note
user, 01, ..., result > 500 ? ..., pass|outlier|inconclusive, ...
admin, 01, ..., result > 500 ? ..., pass|outlier|inconclusive, ...
```

Ground truth chỉ dùng trong phân tích sau thí nghiệm: bạn biết mình đã đăng
nhập `user` hay `admin`. Attacker page không được có role input, expected answer
hoặc server-side verdict.

## Câu hỏi 1 — Tách attacker-visible timing khỏi ground truth

Attacker-visible evidence là thời gian comparator frame hoàn tất. Ground truth
là role toy mà bạn đã chủ động đăng nhập trước trial. Hai thứ này phải nằm ở
hai cột khác nhau.

Phân tích từng trial:

- `comparator_ms`: số đo browser thấy.
- `classifier_result`: kết quả nhánh cố định `result > 500`.
- `role_ground_truth`: nhãn thật để kiểm tra sau.
- `label`: `pass`, `outlier` hoặc `inconclusive`.

Một báo cáo tốt không chỉ ghi “đúng/sai”. Nó chỉ ra trial nào classifier dự
đoán sai, trial nào timeout gần 360 giây, và trial nào không đủ sạch để dùng.

## Câu hỏi 2 — Thống kê mô tả, không tuning

Tính thống kê mô tả cho từng nhóm role:

- số mẫu hợp lệ và số mẫu bị loại là outlier/inconclusive;
- median, P05 và P95 của `comparator_ms`;
- tỷ lệ nhánh `result > 500`;
- khoảng cách giữa hai phân phối quanh classifier cố định.

P05/P95 ở đây dùng để mô tả separation. Không lấy P05/P95 để tạo ngưỡng mới,
không sửa `500`, không thử nhiều threshold rồi chọn kết quả đẹp nhất.

## Câu hỏi 3 — Confusion matrix và lỗi suy diễn

Tạo confusion matrix từ classifier cố định:

| | Ground truth admin | Ground truth user |
| --- | --- | --- |
| Classified admin | true positive | false positive |
| Classified user | false negative | true negative |

Bạn có thể đổi chiều “positive” nếu báo cáo định nghĩa rõ, nhưng phải giữ một
định nghĩa nhất quán. Phần cần giải thích:

- Type I error: khi classifier báo có tín hiệu cho role A nhưng ground truth là
  role B.
- Type II error: khi classifier bỏ lỡ tín hiệu đáng lẽ phải thấy.
- Vì sao outlier/inconclusive không được ép thành pass.
- Vì sao retry-based classifier, threshold tuning hoặc holder/wait tuning sẽ
  làm mất tính hợp lệ của evidence.

## Câu hỏi 4 — M2 nghĩa là gì với Lab 8?

Lab 8 hiện ở mức M2: fixture, source contract và defense contract được kiểm
tra tự động; timing oracle vẫn là hành vi browser/version-sensitive và cần đánh
giá thủ công bằng dữ liệu. `npm test` chứng minh các invariant tĩnh, không chứng
minh Chromium hôm nay vẫn tái tạo timing distribution của upstream PoC.

Vì vậy báo cáo CP3 phải nói rõ:

- contract tests không phải automated timing regression;
- kết quả timing phụ thuộc Chromium M138-or-earlier và môi trường chạy;
- trial không tách rõ phân phối thì ghi inconclusive;
- mọi nhận xét thống kê chỉ đánh giá separation quanh `result > 500`.

## Bài nộp

Nộp một bản phân tích ngắn gồm:

1. Bảng raw timing tối thiểu 20 mẫu/role.
2. Thống kê median, P05/P95, số outlier và số inconclusive.
3. Confusion matrix theo classifier cố định `result > 500`.
4. Giải thích attacker-visible timing khác gì ground truth.
5. Một đoạn giới hạn M2: không có automated timing regression, không claim
   cross-browser guarantee.

## Tiêu chí PASS

- Không viết hoặc đề xuất runtime fix ở CP3.
- Không chọn, retune hoặc “tối ưu” threshold, holder count, hostname ordering
  hoặc waits.
- Không dùng cookie/body/header/DOM/`Location`, server log, DNS log, debug
  endpoint, observer log hoặc server-side verdict làm oracle.
- Có nhận diện type I/type II, outlier và inconclusive.
- Kết luận thống kê không vượt quá dữ liệu đã thu.

## Câu hỏi thảo luận

1. Nếu median hai nhóm khác nhau nhưng P05/P95 overlap lớn, bạn nên kết luận
   thế nào?
2. Vì sao “classifier đúng 1 lần” yếu hơn confusion matrix nhiều mẫu?
3. Muốn nâng Lab 8 từ M2 lên M3, cần thêm loại artifact nào ngoài static
   contract test?
