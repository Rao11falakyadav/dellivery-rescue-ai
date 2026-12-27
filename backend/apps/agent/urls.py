from django.urls import path

from .views import AgentActivityListView, ProcessConversationView

urlpatterns = [
    path("process/<int:conversation_id>/", ProcessConversationView.as_view(), name="agent-process"),
    path("activity/", AgentActivityListView.as_view(), name="agent-activity"),
]
