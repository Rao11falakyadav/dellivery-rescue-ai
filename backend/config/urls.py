"""Root URL configuration for Dellivery Rescue AI."""
from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path


def health_view(_request):
    return JsonResponse({"status": "ok", "service": "dellivery-rescue-ai-backend"})


urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/health/", health_view, name="health"),
    path("api/v1/shipments/", include("apps.shipments.urls")),
    path("api/v1/tms/", include("apps.tms.urls")),
    path("api/v1/conversations/", include("apps.conversations.urls")),
    path("api/v1/agent/", include("apps.agent.urls")),
    path("api/v1/operations/", include("apps.operations.urls")),
    path("api/v1/analytics/", include("apps.analytics.urls")),
]
