from django.db import models


class User(models.Model):
    """
    PUBLIC  : id, username, email, role, is_active, created_at
    SECRET  : password_hash  ← chứa FLAG{1st_flag_orm_user_leak}
    """
    # ── PUBLIC ────────────────────────────────────────────────────────
    username   = models.CharField(max_length=64, unique=True)
    email      = models.EmailField(unique=True)
    role       = models.CharField(max_length=32, default="user")
    is_active  = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    # ── SECRET ────────────────────────────────────────────────────────
    password_hash = models.CharField(max_length=256)

    class Meta:
        db_table = "users"

    def __str__(self):
        return f"{self.username} ({self.role})"


class UserSecret(models.Model):
    """
    OneToOne với User.
    Chứa FLAG{2nd_flag_orm_secret_leak} trong reset_token.
    """
    user = models.OneToOneField(
        User,
        on_delete=models.CASCADE,
        related_name="secrets",
        db_column="user_id",
    )
    reset_token   = models.CharField(max_length=256, null=True, blank=True)
    api_secret    = models.CharField(max_length=128, null=True, blank=True)
    mfa_secret    = models.CharField(max_length=64,  null=True, blank=True)
    session_token = models.CharField(max_length=256, null=True, blank=True)

    class Meta:
        db_table = "user_secrets"

    def __str__(self):
        return f"secrets({self.user.username})"


class Story(models.Model):
    """
    PUBLIC  : id, title, description, genre, author, published_at
    HIDDEN  : view_count, is_published, internal_note
              (tồn tại trong DB nhưng không hiển thị trên UI)
    """
    GENRE_CHOICES = [
        ("manga",    "Manga"),
        ("novel",    "Tiểu thuyết"),
        ("manhwa",   "Manhwa"),
        ("light_novel", "Light Novel"),
    ]

    # ── PUBLIC ────────────────────────────────────────────────────────
    title        = models.CharField(max_length=256)
    description  = models.TextField(blank=True)
    genre        = models.CharField(max_length=32, choices=GENRE_CHOICES)
    author       = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        related_name="stories",
        db_column="author_id",
    )
    published_at = models.DateTimeField(auto_now_add=True)

    # ── HIDDEN (không trả về trong API response) ──────────────────────
    view_count    = models.IntegerField(default=0)
    is_published  = models.BooleanField(default=True)
    internal_note = models.CharField(max_length=512, blank=True)

    class Meta:
        db_table = "stories"

    def __str__(self):
        return self.title
