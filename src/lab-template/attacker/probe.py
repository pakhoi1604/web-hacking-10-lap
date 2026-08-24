"""
attacker/probe — harness đo Ở ĐÚNG VỊ TRÍ CỦA ATTACKER.

Nguyên tắc "evidence separation" của khóa luận:
  - probe chỉ được dùng những gì attacker thực sự quan sát được:
    status code, headers, body, ĐỘ DÀI phản hồi, THỜI GIAN — tùy mô hình đe dọa.
  - probe TUYỆT ĐỐI không đọc log server / observer để "biết" kết quả.
  - probe chỉ chạy các phép thử đã định nghĩa trong checkpoint (controlled
    capability), KHÔNG phải một scanner/brute-forcer tổng quát.
"""
import sys, time, urllib.request, urllib.error, urllib.parse

BASE = "http://127.0.0.1:8080"


def measure(route: str, payload: str) -> dict:
    """Trả về CHỈ các đặc trưng attacker quan sát được."""
    url = f"{BASE}{route}/render?input={urllib.parse.quote(payload)}"
    t0 = time.perf_counter()
    try:
        with urllib.request.urlopen(url, timeout=5) as r:
            body = r.read()
            status, headers = r.status, dict(r.headers)
    except urllib.error.HTTPError as e:
        body, status, headers = e.read(), e.code, dict(e.headers)
    dt = time.perf_counter() - t0
    return {"status": status, "len": len(body), "ms": round(dt * 1000, 1)}
    # ^ KHÔNG trả nội dung log; chỉ tín hiệu quan sát được từ ngoài.


def probe(route: str, payloads: list[str]) -> list[dict]:
    """Chạy tập probe của checkpoint; ghi bảng feature để lập luận oracle."""
    rows = []
    for p in payloads:
        m = measure(route, p)
        m["payload"] = p
        rows.append(m)
    return rows


if __name__ == "__main__":
    route = sys.argv[1] if len(sys.argv) > 1 else "/insecure"
    # TODO: SV thay bằng tập probe đúng của kỹ thuật (baseline + biến thể).
    demo_payloads = ["baseline", "probe-A", "probe-B"]
    for row in probe(route, demo_payloads):
        print(row)
