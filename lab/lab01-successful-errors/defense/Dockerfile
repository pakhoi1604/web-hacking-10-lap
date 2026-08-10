FROM python:3.11-slim@sha256:db3ff2e1800a8581e2c48a27c3995339d47bdf046da21c7627accd3d51053a93
WORKDIR /app
# Cài đúng version đã pin trong requirements.txt để môi trường tái lập (M3)
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app.py .
COPY templates/ templates/
# Site MangaVerse (bản vá) — FE tĩnh, COPY vào image (tương thích read_only)
COPY ui/ ui/
# Không có flag nào trong defense container
CMD ["python", "app.py"]
