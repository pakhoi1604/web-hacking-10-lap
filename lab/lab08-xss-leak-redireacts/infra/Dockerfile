FROM nginx:1.27-alpine

COPY nginx-main.conf /etc/nginx/nginx.conf
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY entrypoint.sh /usr/local/bin/lab08-nginx-entrypoint.sh
RUN chmod +x /usr/local/bin/lab08-nginx-entrypoint.sh

EXPOSE 443 8080

ENTRYPOINT ["/usr/local/bin/lab08-nginx-entrypoint.sh"]
