# CP7 - Doc Private Object Trong MinIO Bang Burp Suite

## Muc Tieu

Chung minh impact sau khi leak credential tu CP6: dung credential do de doc object rieng tu fake MinIO.

Flag nam trong object:

```text
manga-private/secret.txt
```

Flag mong doi:

```text
FLAG{minio_private_object_read_with_leaked_imds_key}
```

## Cach 1 - Dung MinIO Console Qua Browser

Mo browser dang di qua Burp Proxy va truy cap:

```text
http://127.0.0.1:9001/
```

Dang nhap bang credential leak duoc o CP6:

```text
Access Key: ec2datasynckey
Secret Key: FLAG{imds_secret_access_key_leaked}
```

Sau khi login:

```text
Buckets
  -> manga-private
  -> secret.txt
```

Mo object `secret.txt` de lay:

```text
FLAG{minio_private_object_read_with_leaked_imds_key}
```

Trong Burp Proxy -> HTTP history, ban cung co the quan sat cac request tu browser toi MinIO console.

## Cach 2 - Dung Burp Repeater Voi Session Cua Browser

Neu muon xem request doc object:

1. Dang nhap MinIO console bang browser qua Burp.
2. Mo object `manga-private/secret.txt`.
3. Vao Burp -> Proxy -> HTTP history.
4. Tim request lien quan toi `secret.txt`.
5. Right click -> Send to Repeater.
6. Bam Send lai de xac nhan response van chua flag.

Ket qua response se chua:

```text
FLAG{minio_private_object_read_with_leaked_imds_key}
```

## Y Nghia

CP7 cho thay credential leak khong chi la thong tin trong log. No co the duoc dung de truy cap tai nguyen noi bo khac. Trong lab nay, MinIO dong vai tro fake S3/object storage.

Defense khong nen chi an flag hay sua MinIO. Defense dung phai nam o victim:

```text
validate moi redirect target
dung khi gap transition khong dinh nghia
khong dump diagnostic chain ra client
```
