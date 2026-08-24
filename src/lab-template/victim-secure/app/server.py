"""
victim-secure — CÙNG chức năng như victim-insecure nhưng đã vá NGUYÊN NHÂN GỐC.

Tiêu chí (kế thừa từ khóa luận):
  - Vá phải KHÔI PHỤC INVARIANT bị phá vỡ (input không thành code; capability
    đúng phạm vi; một nguồn sự thật cho representation; trạng thái bí mật không
    quyết định tín hiệu quan sát được).
  - KHÔNG được coi là đạt nếu chỉ làm nhiễu phép đo (rate-limit, chuẩn hóa thông
    báo lỗi, thêm độ trễ) mà giữ nguyên quan hệ bí mật–tín hiệu.
  - Cùng bộ input với insecure mode phải cho ra kết quả KHÔNG còn phân tách được.
"""
import json, os, time
from flask import Flask, request, Response

app = Flask(__name__)
MODE = os.environ.get("MODE", "secure")
FAKE_SECRET = "FLAG{fake-secret-for-oracle-only}"
LOG = "/var/log/lab/lab.jsonl"


def audit(event, **fields):
    rec = {"ts": time.time(), "mode": MODE, "event": event,
           "rid": request.headers.get("X-Request-ID", "-"), **fields}
    os.makedirs(os.path.dirname(LOG), exist_ok=True)
    with open(LOG, "a") as f:
        f.write(json.dumps(rec, ensure_ascii=False) + "\n")


@app.get("/healthz")
def healthz():
    return {"ok": True, "mode": MODE}


@app.route("/render", methods=["GET", "POST"])
def render():
    payload = request.values.get("input", "")
    audit("request", input_len=len(payload))

    # ========================= TODO (SV điền) ============================
    # Cài đặt bản vá xử lý NGUYÊN NHÂN GỐC. Ví dụ khung (SSTI):
    #   - render một template CỐ ĐỊNH, truyền input dưới dạng BIẾN DỮ LIỆU;
    #   - error boundary thống nhất, không phản chiếu exception ra client.
    #
    # observable = do_secure_thing(payload)   # cùng interface, khác bản chất
    # return Response(observable, status=200)
    # ====================================================================

    return Response("TODO: cài bản vá gốc tại đây\n", status=501)


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000)
