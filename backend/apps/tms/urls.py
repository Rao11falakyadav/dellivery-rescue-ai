from django.urls import path

from .views import NDRWebhookView, PollNDRView, TMSCallLogListView

urlpatterns = [
    path("webhooks/ndr/", NDRWebhookView.as_view(), name="tms-webhook-ndr"),
    path("poll/", PollNDRView.as_view(), name="tms-poll"),
    path("logs/", TMSCallLogListView.as_view(), name="tms-logs"),
]
