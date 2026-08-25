# Evidence Contract

`insecure/` và `secure/` chứa raw output của lần chạy cục bộ. Git bỏ qua các file
này theo mặc định. `regression/summary.json` là verdict nhỏ, có thể commit khi
cần làm con trỏ M3.

Target summary dùng strict schema (thiếu field/sai kiểu thì fail) gồm:

- `schemaVersion`, `timestamp`, `runId`, `target`;
- image identity được thu ngay sau khi dựng, gắn nhãn đúng mode, và chỉ giữ
  `id`, `repository`, `tag`, `platform`;
- exact attacker observations, boolean `expected`/`observed`, `target`, `pass`;
- positive/negative controls và con trỏ ground truth tách riêng.

Ground truth dùng `evidence/<mode>/ground-truth.json`, cùng `runId` và `target`
với summary. Mỗi check có `kind`, `caseId`, `event`, `matched`, `pass`; secure
mode phải có cả required checks và forbidden checks để chứng minh không còn
đường xử lý secret-dependent.

`regression/summary.json` là envelope tổng hợp có `lab`, matrix hai mode,
controls, image identities và `error` khi runner không hoàn tất.

Oracle chỉ lấy từ attacker-visible observations. Log, trace, marker và observer
là ground truth riêng, không được dùng thay oracle. JSON được ghi atomic và
runner dùng lock để hai regression không ghi đè nhau; matrix giữ mode đã hoàn
thành nếu mode sau lỗi, còn raw subprocess output không được chép vào verdict.
