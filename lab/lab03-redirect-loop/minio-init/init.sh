#!/bin/sh
sleep 5

mc alias set local http://minio:9000 ec2datasynckey "FLAG{ssrf_r3dir3ct_loop_byp4ss_w4f_4nd_l3ak_1mds_cr3ds}"

# Create buckets
mc mb local/manga-public
mc mb local/manga-private

# Upload public chapters
mc cp /files/ch-001.txt local/manga-public/ch-001.txt
mc cp /files/ch-002.txt local/manga-public/ch-002.txt
mc cp /files/ch-003.txt local/manga-public/ch-003.txt

# Upload secret to private bucket
mc cp /files/secret.txt local/manga-private/secret.txt

# Set manga-public to public read
mc anonymous set download local/manga-public

echo "MinIO init complete"
