from django.urls import path

from .views import EscalationQueueView, ReleaseView, ResolveView, TakeoverView

urlpatterns = [
    path("escalations/", EscalationQueueView.as_view(), name="ops-escalations"),
    path("conversations/<int:pk>/takeover/", TakeoverView.as_view(), name="ops-takeover"),
    path("conversations/<int:pk>/release/", ReleaseView.as_view(), name="ops-release"),
    path("conversations/<int:pk>/resolve/", ResolveView.as_view(), name="ops-resolve"),
]
