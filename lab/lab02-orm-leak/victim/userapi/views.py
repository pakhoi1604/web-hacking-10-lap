"""
INSECURE views — Lab 02: ORM Leak

3 tasks cho sinh viên:
  Task 1: Xác định các field ẩn có thể filter (over-permissive)
  Task 2: Traverse FK sang bảng users → tìm FLAG trong password_hash
  Task 3: Traverse 2-hop sang bảng user_secrets → tìm FLAG trong reset_token
"""
import logging
import time

from django.db import connection
from django.shortcuts import render
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status

from .models import Story
from .serializers import StorySerializer

logger = logging.getLogger("userapi")


def index(request):
    """Render UI trang chủ."""
    return render(request, "userapi/index.html")


@api_view(["GET"])
def search_stories(request):
    """
    [INSECURE] Search truyện theo filter_field + filter_value.

    Endpoint bình thường cho phép tìm truyện theo title, genre, ...
    Nhưng KHÔNG có whitelist → attacker có thể:

    Task 1 — filter field ẩn trong bảng stories:
    Task 2 — traverse FK sang bảng users (1 hop):
    Task 3 — traverse FK sang bảng user_secrets (2 hop):

    """
    filter_field     = request.query_params.get("filter_field", "").strip()
    filter_value_raw = request.query_params.get("filter_value", "").strip()

    if not filter_field or not filter_value_raw:
        # Trả về tất cả stories nếu không có filter (cho UI hiển thị)
        stories = Story.objects.select_related("author").filter(is_published=True)
        return Response(StorySerializer(stories, many=True).data)

    filter_value = _parse_value(filter_value_raw)

    try:
        filter_kwargs = {filter_field: filter_value}
        queryset = Story.objects.select_related("author").filter(**filter_kwargs)
        results  = list(queryset)
    except Exception as exc:
        logger.warning("[INSECURE] invalid filter | field=%s | error=%s", filter_field, exc)
        return Response({"error": "Invalid filter"}, status=status.HTTP_400_BAD_REQUEST)

    logger.warning(
        "[INSECURE] search | field=%s | value=%s | hits=%d",
        filter_field, filter_value_raw, len(results),
    )

    return Response(StorySerializer(results, many=True).data)


@api_view(["GET"])
def search_stories_timing(request):
    """
    [INSECURE - TIMING ORACLE] Giống search_stories nhưng pg_sleep(0.5) khi có kết quả.
    """
    filter_field     = request.query_params.get("filter_field", "").strip()
    filter_value_raw = request.query_params.get("filter_value", "").strip()

    if not filter_field:
        return Response({"error": "Missing filter_field"}, status=status.HTTP_400_BAD_REQUEST)

    filter_value = _parse_value(filter_value_raw)

    try:
        filter_kwargs = {filter_field: filter_value}
        results = list(Story.objects.filter(**filter_kwargs))
    except Exception as exc:
        return Response({"error": "Invalid filter"}, status=status.HTTP_400_BAD_REQUEST)

    if results:
        with connection.cursor() as cursor:
            cursor.execute("SELECT pg_sleep(0.5)")

    logger.warning(
        "[INSECURE][TIMING] field=%s | value=%s | hits=%d",
        filter_field, filter_value_raw, len(results),
    )

    return Response(StorySerializer(results, many=True).data)


@api_view(["GET"])
def health(request):
    return Response({"status": "ok", "app": "victim-insecure"})


def _parse_value(raw: str):
    if raw.lower() == "true":  return True
    if raw.lower() == "false": return False
    if raw.lower() in ("none", "null"): return None
    if "," in raw: return [v.strip() for v in raw.split(",")]
    return raw
