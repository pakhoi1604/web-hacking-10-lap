FROM minio/mc
COPY init.sh /init.sh
COPY files/ /files/
ENTRYPOINT ["/bin/sh", "/init.sh"]
