# flag_util.py — single source of truth for Lab 01 flags.
#
# Cùng một hàm sinh cờ được dùng ở HAI nơi để cờ khai thác == cờ nộp:
#   1) Lúc build image (Dockerfile) — ghi cờ vào file trên đĩa.
#   2) Lúc chạy (/check trong app.py) — tính cờ kỳ vọng để chấm.
#
# Định dạng giữ prefix mô tả để auto-grader (tests/payloads.mjs) vẫn khớp,
# phần đuôi là HMAC theo MSSV nên mỗi sinh viên có cờ riêng.
import hashlib
import hmac
import os
import sys

# Prefix cố định cho từng task (giữ marker cho auto-grader), đuôi sinh theo MSSV.
PREFIX = {
    "task2": "SSTI_BASIC",
    "task3": "RCE_0wn3d",
    "task4": "BYPASS_F1lt3r",
}


def make_flag(task, mssv=None, secret=None):
    """Sinh cờ per-MSSV: FLAG{<PREFIX>_<hmac12>}.

    MSSV và secret lấy từ env (mặc định giữ lab chạy được khi chưa set MSSV).
    """
    mssv = mssv or os.environ.get("MSSV", "DEFAULT")
    secret = secret or os.environ.get("FLAG_SECRET", "lab01-ssti-2026")
    digest = hmac.new(
        secret.encode(),
        f"{mssv}:{task}".encode(),
        hashlib.sha256,
    ).hexdigest()[:12]
    return f"FLAG{{{PREFIX[task]}_{digest}}}"


if __name__ == "__main__":
    # CLI cho bước plant trong Dockerfile: `python flag_util.py task2`.
    # In thẳng cờ, KHÔNG kèm newline để nội dung file đúng bằng cờ.
    sys.stdout.write(make_flag(sys.argv[1]))
