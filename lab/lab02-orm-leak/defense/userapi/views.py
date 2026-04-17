"""
SECURE views — Lab 02: ORM Leak (Defense)

Các biện pháp phòng thủ đã áp dụng:
  1. Whitelist ALLOWED_FILTER_FIELDS — từ chối 403 nếu field không nằm trong danh sách
  2. Tách FilterSchema khỏi ResponseSchema — field có thể filter ≠ field trả về
  3. Rate limiting đơn giản theo IP (in-memory, không dùng cache)
  4. Logging chi tiết các attempt bị từ chối
"""
import logging
import time
from collections import defaultdict
from threading import Lock

from django.shortcuts import render
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status

from .models import Story
from .serializers import StorySerializer

logger = logging.getLogger("userapi")


# ---------------------------------------------------------------------------
# 1. WHITELIST — chỉ cho phép filter theo các trường này
# ---------------------------------------------------------------------------
ALLOWED_FILTER_FIELDS = {
    "title",
    "title__icontains",
    "genre",
    "genre__iexact",
    "is_published",
    "author__username",
    "author__username__icontains",
    "author__role",
}


# ---------------------------------------------------------------------------
# 2. RATE LIMITER — tối đa MAX_REQUESTS request mỗi WINDOW giây mỗi IP
# ---------------------------------------------------------------------------
MAX_REQUESTS = 30   # request
WINDOW       = 60   # giây

_rate_lock   = Lock()
_rate_store: dict[str, list[float]] = defaultdict(list)


def _is_rate_limited(ip: str) -> bool:
    now = time.monotonic()
    with _rate_lock:
        timestamps = _rate_store[ip]
        # Loại bỏ các timestamp cũ hơn WINDOW giây
        _rate_store[ip] = [t for t in timestamps if now - t < WINDOW]
        if len(_rate_store[ip]) >= MAX_REQUESTS:
            return True
        _rate_store[ip].append(now)
        return False


# ---------------------------------------------------------------------------
# Views
# ---------------------------------------------------------------------------

def index(request):
    """Render UI trang chủ."""
    return render(request, "userapi/index.html")


@api_view(["GET"])
def search_stories(request):
    """
    [SECURE] Search truyện theo filter_field + filter_value.

    Các thay đổi so với insecure:
      - Kiểm tra filter_field có trong ALLOWED_FILTER_FIELDS trước khi query
      - Rate limiting theo IP
      - Trả về 403 (không phải 400) khi field bị từ chối để phân biệt rõ với lỗi syntax
    """
    ip = _get_client_ip(request)

    # --- Rate limit ---
    if _is_rate_limited(ip):
        logger.warning("[SECURE] rate_limited | ip=%s", ip)
        return Response(
            {"error": "Too many requests. Slow down."},
            status=status.HTTP_429_TOO_MANY_REQUESTS,
        )

    filter_field     = request.query_params.get("filter_field", "").strip()
    filter_value_raw = request.query_params.get("filter_value", "").strip()

    if not filter_field or not filter_value_raw:
        stories = Story.objects.select_related("author").filter(is_published=True)
        return Response(StorySerializer(stories, many=True).data)

    # --- Whitelist check ---
    if filter_field not in ALLOWED_FILTER_FIELDS:
        logger.warning(
            "[SECURE] blocked_field | ip=%s | field=%s | value=%s",
            ip, filter_field, filter_value_raw,
        )
        return Response(
            {"error": "Filter field not allowed."},
            status=status.HTTP_403_FORBIDDEN,
        )

    filter_value = _parse_value(filter_value_raw)

    try:
        queryset = Story.objects.select_related("author").filter(
            **{filter_field: filter_value}
        )
        results = list(queryset)
    except Exception as exc:
        logger.error("[SECURE] query_error | field=%s | error=%s", filter_field, exc)
        return Response({"error": "Invalid filter"}, status=status.HTTP_400_BAD_REQUEST)

    logger.info(
        "[SECURE] search_ok | ip=%s | field=%s | hits=%d",
        ip, filter_field, len(results),
    )

    return Response(StorySerializer(results, many=True).data)


@api_view(["GET"])
def search_stories_timing(request):
    """
    [SECURE] Phiên bản timing — pg_sleep đã bị loại bỏ hoàn toàn.

    Timing oracle bị vô hiệu hoá bằng cách:
      - Không gọi pg_sleep dù có hay không có kết quả
      - Áp dụng cùng whitelist với search_stories
    """
    ip = _get_client_ip(request)

    if _is_rate_limited(ip):
        return Response(
            {"error": "Too many requests."},
            status=status.HTTP_429_TOO_MANY_REQUESTS,
        )

    filter_field     = request.query_params.get("filter_field", "").strip()
    filter_value_raw = request.query_params.get("filter_value", "").strip()

    if not filter_field:
        return Response({"error": "Missing filter_field"}, status=status.HTTP_400_BAD_REQUEST)

    # --- Whitelist check ---
    if filter_field not in ALLOWED_FILTER_FIELDS:
        logger.warning(
            "[SECURE][TIMING] blocked_field | ip=%s | field=%s",
            ip, filter_field,
        )
        return Response(
            {"error": "Filter field not allowed."},
            status=status.HTTP_403_FORBIDDEN,
        )

    filter_value = _parse_value(filter_value_raw)

    try:
        results = list(Story.objects.filter(**{filter_field: filter_value}))
    except Exception:
        return Response({"error": "Invalid filter"}, status=status.HTTP_400_BAD_REQUEST)

    # KHÔNG pg_sleep — timing oracle bị loại bỏ
    logger.info("[SECURE][TIMING] field=%s | hits=%d", filter_field, len(results))

    return Response(StorySerializer(results, many=True).data)


@api_view(["GET"])
def health(request):
    return Response({"status": "ok", "app": "victim-secure"})


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _parse_value(raw: str):
    if raw.lower() == "true":           return True
    if raw.lower() == "false":          return False
    if raw.lower() in ("none", "null"): return None
    if "," in raw:                      return [v.strip() for v in raw.split(",")]
    return raw


def _get_client_ip(request) -> str:
    x_forwarded = request.META.get("HTTP_X_FORWARDED_FOR")
    if x_forwarded:
        return x_forwarded.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR", "unknown")