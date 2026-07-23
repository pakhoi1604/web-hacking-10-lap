# Instrumentation tạm thời

Chỉ dùng sau khi Gate 3 fail. Instrumentation không thuộc victim source và
không được commit vào image production. Ghi correlation ID của request cùng:

- `isNextDataRequest`, `isSSG`, `ssgCacheKey`;
- `ResponseCache.get(key)`;
- `IncrementalCache.get(key)` và `set(key)`;
- `revalidate` và cache-entry kind.

Kết luận native replay chỉ hợp lệ khi poison `set(K)` và clean request có
`get(K)`/cache hit với cùng key. Nếu clean key là `null`, ghi kết quả âm thay vì
đổi topology hoặc thêm cache ngoài.
