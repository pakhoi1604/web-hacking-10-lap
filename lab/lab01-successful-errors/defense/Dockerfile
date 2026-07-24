FROM python:3.11-slim
WORKDIR /app
# Cài đúng version đã pin trong requirements.txt để môi trường tái lập (M3)
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app.py .
COPY templates/ templates/
# Không có flag nào trong defense container
CMD ["python", "app.py"]
