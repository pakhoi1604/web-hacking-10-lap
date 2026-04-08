FROM python:3.11-slim
WORKDIR /app
RUN pip install flask
COPY app.py .
COPY templates/ templates/
# Không có flag nào trong defense container
CMD ["python", "app.py"]
