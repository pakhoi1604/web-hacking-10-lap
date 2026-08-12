FROM python:3.11-slim@sha256:db3ff2e1800a8581e2c48a27c3995339d47bdf046da21c7627accd3d51053a93
WORKDIR /app
# MSSV per-sinh-viên: build-arg → ENV (bake vào image) để cả cờ file (lúc build)
# và /check (lúc chạy) dùng CÙNG một MSSV/secret. Mặc định DEFAULT để lab chạy ngay.
ARG MSSV=DEFAULT
ARG FLAG_SECRET=lab01-ssti-2026
ENV MSSV=${MSSV}
ENV FLAG_SECRET=${FLAG_SECRET}
# Cài đúng version đã pin trong requirements.txt để môi trường tái lập (M3)
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app.py .
COPY flag_util.py .
# Giao diện học tập (FE tĩnh) nằm trong image — tương thích read_only (không ghi runtime).
COPY ui/ ui/
# Cờ sinh theo MSSV lúc build (flag_util CLI). Giữ nguyên đường dẫn file để doc/test khớp.
RUN mkdir -p /app/secret \
    && python flag_util.py task2 > /app/secret/flag_task2.txt \
    && python flag_util.py task3 > /flag_rce.txt
CMD ["python", "app.py"]