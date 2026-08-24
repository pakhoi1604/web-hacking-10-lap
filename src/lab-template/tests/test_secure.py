"""
Kiểm thử SECURE mode (hồi quy): CÙNG bộ input, oracle KHÔNG còn phân tách.

Đây là tiêu chí phân biệt "vá nguyên nhân gốc" với "che triệu chứng":
secure mode phải hội tụ về baseline / không còn phân loại được trạng thái,
CHỨ KHÔNG chỉ giảm độ rõ của tín hiệu.
"""
import probe


def test_secure_removes_state_separation(base_url):
    probe.BASE = base_url
    # DÙNG ĐÚNG bộ input như test_insecure — regression phải đối chiếu trước/sau.
    rows = probe.probe("/secure", ["secret-is-A", "secret-is-B"])
    feat_a, feat_b = rows[0], rows[1]

    assert (feat_a["status"], feat_a["len"]) == (feat_b["status"], feat_b["len"]), \
        "secure mode: hai trạng thái phải hội tụ, oracle không còn phân tách"
