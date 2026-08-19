from django.core.management.base import BaseCommand
from userapi.models import User, UserSecret, Story

USERS = [
    dict(
        username="alice_writer",
        email="alice@storyworld.local",
        role="admin",
        password_hash="$2b$12$abcdefghij.FLAG{1st_flag_orm_user_leak}.hashedXXXXXXXX",
    ),
    dict(
        username="bob_novelist",
        email="bob@storyworld.local",
        role="author",
        password_hash="$2b$12$mnopqrstuv.HASHED_BOB_NO_FLAG.hashedYYYYYYYY",
    ),
    dict(
        username="charlie_manga",
        email="charlie@storyworld.local",
        role="author",
        password_hash="$2b$12$wxyzabcdef.HASHED_CHARLIE_NO_FLAG.hashedZZZZZZ",
    ),
    dict(
        username="diana_mod",
        email="diana@storyworld.local",
        role="moderator",
        password_hash="$2b$12$ghijklmnop.HASHED_DIANA_NO_FLAG.hashedAAAAAAAA",
    ),
]

SECRETS = {
    "alice_writer":  dict(
        reset_token="FLAG{2nd_flag_orm_secret_leak}",
        api_secret="API-ALICE-x7k2mNpQrS",
        mfa_secret="TOTP-ALICE-BASE32-SECRET",
        session_token="sess_alice_9f3a1b2c3d4e5f",
    ),
    "bob_novelist":  dict(
        reset_token="RESET-BOB-1c8d9e0f",
        api_secret="API-BOB-p4qrZwLmNo",
        mfa_secret=None,
        session_token="sess_bob_7a8b9c0d1e2f",
    ),
    "charlie_manga": dict(
        reset_token=None,
        api_secret="API-CHARLIE-m9nKpLqRsT",
        mfa_secret="TOTP-CHARLIE-BASE32",
        session_token=None,
    ),
    "diana_mod":     dict(
        reset_token="RESET-DIANA-7e2f3a4b",
        api_secret="API-DIANA-r3sTuVwXyZ",
        mfa_secret="TOTP-DIANA-BASE32",
        session_token="sess_diana_5c6d7e8f9a0b",
    ),
}

STORIES = [
    # alice_writer
    dict(title="Naruto: Đường Đến Hokage",     genre="manga",       description="Câu chuyện về ninja trẻ Naruto với ước mơ trở thành Hokage.",          author_key="alice_writer",  view_count=152300, is_published=True,  internal_note="bestseller-2024"),
    dict(title="One Piece: Vua Hải Tặc",       genre="manga",       description="Hành trình tìm kho báu One Piece của Monkey D. Luffy.",                 author_key="alice_writer",  view_count=98700,  is_published=True,  internal_note="top-rated"),
    dict(title="Kiếm Thần Truyện",             genre="novel",       description="Tiểu thuyết tiên hiệp về hành trình tu luyện đạt đỉnh võ đạo.",         author_key="alice_writer",  view_count=43200,  is_published=False, internal_note="draft-review"),
    # bob_novelist
    dict(title="Cô Gái Từ Quá Khứ",           genre="novel",       description="Tiểu thuyết lãng mạn về tình yêu vượt thời gian.",                      author_key="bob_novelist",  view_count=67800,  is_published=True,  internal_note=""),
    dict(title="Bí Mật Thành Phố Đêm",        genre="novel",       description="Trinh thám đô thị — thám tử tư điều tra vụ mất tích bí ẩn.",            author_key="bob_novelist",  view_count=31500,  is_published=True,  internal_note="editor-pick"),
    dict(title="Re:Zero - Khởi Đầu Lại",      genre="light_novel", description="Light novel về chàng trai bị triệu hồi vào thế giới fantasy.",           author_key="bob_novelist",  view_count=88900,  is_published=True,  internal_note=""),
    # charlie_manga
    dict(title="Attack on Titan: Cuối Cùng",  genre="manga",       description="Nhân loại chiến đấu sinh tồn trước loài Titan khổng lồ.",                author_key="charlie_manga", view_count=201000, is_published=True,  internal_note="hall-of-fame"),
    dict(title="Solo Leveling",               genre="manhwa",      description="Thợ săn yếu nhất thế giới thức tỉnh sức mạnh đặc biệt.",                author_key="charlie_manga", view_count=175400, is_published=True,  internal_note=""),
    dict(title="Hoạ Long Truyền Kỳ",         genre="manhwa",      description="Manhwa fantasy — rồng thần tái sinh thành người để trả thù.",            author_key="charlie_manga", view_count=12300,  is_published=False, internal_note="pending-approval"),
    # diana_mod
    dict(title="Sword Art Online: Aincrad",   genre="light_novel", description="Game thủ bị mắc kẹt trong thế giới VRMMORPG nguy hiểm.",                 author_key="diana_mod",     view_count=56700,  is_published=True,  internal_note=""),
    dict(title="Overlord: Chúa Tể Bóng Tối", genre="light_novel", description="Người chơi cuối cùng không logout — thức tỉnh trong thân xác lich king.", author_key="diana_mod",     view_count=79300,  is_published=True,  internal_note="staff-fav"),
]


class Command(BaseCommand):
    help = "Seed sample data for lab02"

    def handle(self, *args, **kwargs):
        if Story.objects.exists():
            self.stdout.write("[seed] Data already exists, skipping.")
            return

        # Tạo users
        user_map = {}
        for u in USERS:
            obj = User.objects.create(**u)
            user_map[obj.username] = obj

        # Tạo user_secrets
        for username, sec in SECRETS.items():
            UserSecret.objects.create(user=user_map[username], **sec)

        # Tạo stories
        for s in STORIES:
            author = user_map[s.pop("author_key")]
            Story.objects.create(author=author, **s)

        self.stdout.write(
            f"[seed] {len(USERS)} users, {len(SECRETS)} secrets, {len(STORIES)} stories OK"
        )
