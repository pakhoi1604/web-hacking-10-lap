#!/usr/bin/env python3
"""
runner — điều phối một lần chạy lab đầy đủ và xuất báo cáo pass/fail.

Vòng đời: up -> chờ healthz -> chạy pytest (insecure + secure) -> thu evidence
          -> ghi evidence/report.json + metadata phiên bản (tái lập).

Giữ đúng ranh giới của khóa luận: runner CHỈ gọi các test đã định nghĩa, local-only,
KHÔNG biến bộ lab thành công cụ quét tổng quát.
"""
import json, os, pathlib, subprocess, sys, time, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
EVID = ROOT / "evidence"
PORT = os.environ.get("GATEWAY_PORT", "8080")
BASE = f"http://127.0.0.1:{PORT}"


def sh(*cmd, **kw):
    return subprocess.run(cmd, cwd=ROOT, **kw)


def wait_healthz(timeout=60):
    for _ in range(timeout):
        try:
            urllib.request.urlopen(f"{BASE}/", timeout=2)
            return True
        except Exception:
            time.sleep(1)
    return False


def collect_metadata() -> dict:
    """Ghi lại phiên bản đã pin để đối chiếu khi image/framework nâng cấp."""
    try:
        images = subprocess.check_output(
            ["docker", "compose", "images", "--format", "json"], cwd=ROOT, text=True)
    except Exception:
        images = ""
    return {"ts": time.time(), "base_url": BASE, "images": images}


def main():
    EVID.mkdir(exist_ok=True)
    sh("docker", "compose", "up", "-d", "--build")
    if not wait_healthz():
        print("gateway không sẵn sàng", file=sys.stderr)
        sh("docker", "compose", "logs")
        sys.exit(2)

    r = sh("python", "-m", "pytest", "tests/", "-v",
           "--junitxml", str(EVID / "results.xml"))

    report = {"passed": r.returncode == 0, "meta": collect_metadata()}
    (EVID / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2))

    sh("docker", "compose", "down", "-v")
    print("PASS" if report["passed"] else "FAIL", "-> evidence/report.json")
    sys.exit(r.returncode)


if __name__ == "__main__":
    main()
