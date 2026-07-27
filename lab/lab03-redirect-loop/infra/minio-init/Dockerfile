FROM minio/mc@sha256:a7fe349ef4bd8521fb8497f55c6042871b2ae640607cf99d9bede5e9bdf11727
COPY init.sh /init.sh
COPY files/ /files/
ENTRYPOINT ["/bin/sh", "/init.sh"]
