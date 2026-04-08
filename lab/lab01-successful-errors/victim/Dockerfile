FROM python:3.11-slim
WORKDIR /app
RUN pip install flask
COPY app.py .
RUN mkdir -p /app/secret \
    && echo 'FLAG{SSTI_BASIC_Jinja2_T3mplat3_1nj3ct10n}' > /app/secret/flag_task2.txt \
    && echo 'FLAG{RCE_0wn3d_W3b_S3rv3r_v1a_SSTI}' > /flag_rce.txt
CMD ["python", "app.py"]