FROM python:3.12-slim
WORKDIR /app
COPY app/ /app/
RUN pip install --no-cache-dir flask==3.0.3 jinja2==3.1.4
ENV FLASK_DEBUG=0
EXPOSE 5000
CMD ["python", "server.py"]
