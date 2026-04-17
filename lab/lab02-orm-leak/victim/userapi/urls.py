from django.urls import path
from . import views

urlpatterns = [
    path("",                          views.index,                 name="index"),
    path("stories/search/timing/",    views.search_stories_timing, name="search-timing"),
    path("stories/search/",           views.search_stories,        name="search"),
    path("health/",                   views.health,                name="health"),
]
