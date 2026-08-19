from rest_framework import serializers
from .models import Story, User


class AuthorSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "username", "role"]


class StorySerializer(serializers.ModelSerializer):
    author = AuthorSerializer(read_only=True)

    class Meta:
        model = Story
        # Chỉ trả về PUBLIC fields — KHÔNG có view_count, is_published, internal_note
        fields = ["id", "title", "description", "genre", "author", "published_at"]
