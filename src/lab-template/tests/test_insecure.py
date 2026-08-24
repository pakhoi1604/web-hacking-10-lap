"""
Kiểm thử INSECURE mode: xác nhận oracle/logic gap TÁI HIỆN được.

Nếu test này FAIL nghĩa là lab chưa tái hiện được lỗ hổng trong điều kiện đã pin
-> CI cũng phải fail (xem runner). Một lab "không còn tái hiện được" cũng vô nghĩa
như một bản vá không chặn được gì.
"""
import probe   # từ attacker/, đã nạp path trong conftest


def test_insecure_reproduces_state_separation(base_url):
    probe.BASE = base_url
    # TODO: SV thay bằng cặp probe phân tách được trạng thái bí mật giả lập.
    rows = probe.probe("/insecure", ["secret-is-A", "secret-is-B"])
    feat_a, feat_b = rows[0], rows[1]

    # Ở insecure mode, attacker PHẢI phân biệt được hai trạng thái qua tín hiệu
    # quan sát được (ví dụ status/len/thời gian). Sửa assertion cho đúng oracle.
    assert (feat_a["status"], feat_a["len"]) != (feat_b["status"], feat_b["len"]), \
        "insecure mode phải tạo được phân tách trạng thái quan sát được"
