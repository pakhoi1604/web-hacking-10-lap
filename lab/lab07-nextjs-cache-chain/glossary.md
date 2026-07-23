# Thuật ngữ Lab07

## Data request

`__nextDataReq=1` yêu cầu Pages Router trả JSON `pageProps`. Bản thân hành vi
này chưa phải bằng chứng CVE hay DoS.

## Classification gap

`x-now-route-matches` có thể khiến SSR request bị phân loại cacheable và phát
`Cache-Control: s-maxage=1, stale-while-revalidate`. Đây chỉ là Gate 2.

## Native replay

Poison request ghi key `K`, sau đó normal request không có trigger đọc cùng
`K` và nhận marker/render ID của poison. Đây là Gate 3 và là điều kiện duy nhất
để kết luận DoS trong lab.

## Evidence âm

Nếu normal request tạo render ID mới hoặc cache lookup key là `null`, fixture
không tái hiện replay. Không thêm proxy cache để thay đổi kết luận này.
