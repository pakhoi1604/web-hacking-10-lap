"""
victim-insecure — service chứa cấu hình/logic KHÔNG an toàn cần nghiên cứu.

SV chỉ cần điền phần TODO: cài đúng logic gap / oracle của kỹ thuật.
Mọi thứ khác (log JSONL theo request-id, health check) đã sẵn.

QUY TẮC:
  - Dữ liệu nhạy cảm là GIẢ LẬP (secret dưới đây chỉ để demo phân tách trạng thái).
  - Log ghi ra /var/log/lab là GROUND TRUTH cho observer/giảng viên,
    KHÔNG phải kênh mà attacker được phép đọc.
"""
import json, os, time
from flask import Flask, request, Response

app = Flask(__name__)
MODE = os.environ.get("MODE", "insecure")
FAKE_SECRET = "FLAG{fake-secret-for-oracle-only}"   # dữ liệu giả lập
LOG = "/var/log/lab/lab.jsonl"


def audit(event, **fields):
    """Ghi ground-truth log; observer đọc, attacker thì không."""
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
    # Cài đặt logic KHÔNG an toàn tạo ra oracle / logic gap của kỹ thuật.
    # Ví dụ khung (SSTI blind): đánh giá input như template source rồi
    # BỎ kết quả render, chỉ trả thông báo cố định; phân tách trạng thái
    # phải quan sát được QUA ĐÚNG kênh của attacker (status/độ dài/thời gian…),
    # KHÔNG qua log ở trên.
    #
    # observable = do_insecure_thing(payload, FAKE_SECRET)
    # return Response(observable, status=200)
    # ====================================================================

    return Response("TODO: cài logic insecure tại đây\n", status=501)


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000)   # chỉ reachable trong labnet nội bộ
