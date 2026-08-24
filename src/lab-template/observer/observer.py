"""
observer — đọc JSONL log và dựng timeline theo request-id.

Đây là công cụ GIẢI THÍCH / XÁC NHẬN thí nghiệm cho giảng viên, KHÔNG phải oracle
của attacker. Service này chỉ nằm trong mạng nội bộ, không publish endpoint ra host.
"""
import json, time
from collections import defaultdict

LOG = "/var/log/lab/lab.jsonl"


def tail_timeline():
    seen = 0
    by_rid = defaultdict(list)
    while True:
        try:
            with open(LOG) as f:
                lines = f.readlines()
        except FileNotFoundError:
            time.sleep(1); continue
        for line in lines[seen:]:
            rec = json.loads(line)
            by_rid[rec.get("rid", "-")].append(rec)
            print(f"[{rec['mode']}] rid={rec['rid'][:8]} {rec['event']} {rec}")
        seen = len(lines)
        time.sleep(1)


if __name__ == "__main__":
    tail_timeline()
