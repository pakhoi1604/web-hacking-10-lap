# Checkpoint 1 — Over-permissive filtering (quan sát)

Xem chi tiết payload trong `../guide.md`. CP này liệt kê checklist + verdict kỳ vọng.

## Quan sát cơ chế
- [ ] `GET /api/stories/search/?filter_field=title__icontains&filter_value=Naruto` → hoạt động bình thường (UI dùng).
- [ ] Đổi `filter_field` sang trường ẩn/nhạy cảm vẫn được chấp nhận (KHÔNG whitelist):
  - `author__role`, `is_published`, `view_count__gt`, ...
- [ ] `author__password_hash__startswith=$` trả về non-empty → chứng minh có thể filter theo cột bí mật.

## Câu hỏi thảo luận
- Vì sao truyền thẳng `filter_field` vào `QuerySet.filter(**kwargs)` là nguy hiểm?
- Field nào "công khai" vs "bí mật"? Ranh giới nằm ở đâu trong `models.py`?
