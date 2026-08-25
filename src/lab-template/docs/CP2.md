# CP2 — Tái hiện cơ chế từ vị trí attacker

## Mục tiêu

Chạy checkpoint cố định để tái hiện oracle hoặc hiệu ứng phụ trong insecure mode.

## Nhiệm vụ

1. Dựng profile insecure bằng `./script.sh reset`.
2. Chạy cùng tập input đã khai báo trong `oracle.attack_inputs`.
3. Thu status/body feature/length/timing/redirect/stream mà attacker thật sự thấy.
4. Lặp mẫu nếu kênh quan sát chịu nhiễu.

## Bằng chứng nộp

- Request/response transcript hoặc feature table.
- Kết luận expected/observed có thể kiểm tra lại.
- Raw evidence dưới `evidence/insecure/`; không trộn ground truth vào oracle.
