from django.urls import path, include

urlpatterns = [
    path("",     include("userapi.urls")),
    path("api/", include("userapi.urls")),
]
