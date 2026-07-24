FROM python:3.11-slim
WORKDIR /app
# Cài đúng version đã pin trong requirements.txt để môi trường tái lập (M3)
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app.py .
RUN mkdir -p /app/secret \
    && echo 'FLAG{SSTI_BASIC_Jinja2_T3mplat3_1nj3ct10n}' > /app/secret/flag_task2.txt \
    && echo 'FLAG{RCE_0wn3d_W3b_S3rv3r_v1a_SSTI}' > /flag_rce.txt
CMD ["python", "app.py"]