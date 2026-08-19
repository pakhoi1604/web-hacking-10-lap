from django.db import migrations, models


class Migration(migrations.Migration):
    initial = True
    dependencies = []

    operations = [
        migrations.SeparateDatabaseAndState(
            database_operations=[
                migrations.RunSQL(
                    sql="""
                    CREATE TABLE IF NOT EXISTS "users" (
                        "id"            bigserial    PRIMARY KEY,
                        "username"      varchar(64)  NOT NULL UNIQUE,
                        "email"         varchar(254) NOT NULL UNIQUE,
                        "role"          varchar(32)  NOT NULL DEFAULT 'user',
                        "is_active"     boolean      NOT NULL DEFAULT TRUE,
                        "created_at"    timestamptz  NOT NULL DEFAULT now(),
                        "password_hash" varchar(256) NOT NULL
                    );

                    CREATE TABLE IF NOT EXISTS "user_secrets" (
                        "id"            bigserial    PRIMARY KEY,
                        "user_id"       bigint       NOT NULL UNIQUE
                                        REFERENCES "users"("id") ON DELETE CASCADE,
                        "reset_token"   varchar(256),
                        "api_secret"    varchar(128),
                        "mfa_secret"    varchar(64),
                        "session_token" varchar(256)
                    );

                    CREATE TABLE IF NOT EXISTS "stories" (
                        "id"            bigserial    PRIMARY KEY,
                        "title"         varchar(256) NOT NULL,
                        "description"   text         NOT NULL DEFAULT '',
                        "genre"         varchar(32)  NOT NULL,
                        "author_id"     bigint       REFERENCES "users"("id") ON DELETE SET NULL,
                        "published_at"  timestamptz  NOT NULL DEFAULT now(),
                        "view_count"    integer      NOT NULL DEFAULT 0,
                        "is_published"  boolean      NOT NULL DEFAULT TRUE,
                        "internal_note" varchar(512) NOT NULL DEFAULT ''
                    );
                    """,
                    reverse_sql="""
                        DROP TABLE IF EXISTS "stories";
                        DROP TABLE IF EXISTS "user_secrets";
                        DROP TABLE IF EXISTS "users";
                    """,
                ),
            ],
            state_operations=[
                migrations.CreateModel(
                    name="User",
                    fields=[
                        ("id",            models.BigAutoField(primary_key=True, serialize=False)),
                        ("username",      models.CharField(max_length=64, unique=True)),
                        ("email",         models.EmailField(unique=True)),
                        ("role",          models.CharField(max_length=32, default="user")),
                        ("is_active",     models.BooleanField(default=True)),
                        ("created_at",    models.DateTimeField(auto_now_add=True)),
                        ("password_hash", models.CharField(max_length=256)),
                    ],
                    options={"db_table": "users"},
                ),
                migrations.CreateModel(
                    name="UserSecret",
                    fields=[
                        ("id",            models.BigAutoField(primary_key=True, serialize=False)),
                        ("user",          models.OneToOneField(
                                            to="userapi.User",
                                            on_delete=models.CASCADE,
                                            related_name="secrets",
                                            db_column="user_id",
                                          )),
                        ("reset_token",   models.CharField(max_length=256, null=True, blank=True)),
                        ("api_secret",    models.CharField(max_length=128, null=True, blank=True)),
                        ("mfa_secret",    models.CharField(max_length=64,  null=True, blank=True)),
                        ("session_token", models.CharField(max_length=256, null=True, blank=True)),
                    ],
                    options={"db_table": "user_secrets"},
                ),
                migrations.CreateModel(
                    name="Story",
                    fields=[
                        ("id",            models.BigAutoField(primary_key=True, serialize=False)),
                        ("title",         models.CharField(max_length=256)),
                        ("description",   models.TextField(blank=True)),
                        ("genre",         models.CharField(max_length=32)),
                        ("author",        models.ForeignKey(
                                            to="userapi.User",
                                            on_delete=models.SET_NULL,
                                            null=True,
                                            related_name="stories",
                                            db_column="author_id",
                                          )),
                        ("published_at",  models.DateTimeField(auto_now_add=True)),
                        ("view_count",    models.IntegerField(default=0)),
                        ("is_published",  models.BooleanField(default=True)),
                        ("internal_note", models.CharField(max_length=512, blank=True)),
                    ],
                    options={"db_table": "stories"},
                ),
            ],
        ),
    ]
