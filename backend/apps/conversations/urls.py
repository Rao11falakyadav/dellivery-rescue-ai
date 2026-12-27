from django.urls import path

from .views import (
    ConversationDetailView,
    ConversationListView,
    ConversationMessageCreateView,
    ConversationReminderView,
    EnsureConversationView,
)

urlpatterns = [
    path("", ConversationListView.as_view(), name="conversation-list"),
    path("ensure/", EnsureConversationView.as_view(), name="conversation-ensure"),
    path("<int:pk>/", ConversationDetailView.as_view(), name="conversation-detail"),
    path("<int:pk>/messages/", ConversationMessageCreateView.as_view(), name="conversation-messages"),
    path("<int:pk>/reminder/", ConversationReminderView.as_view(), name="conversation-reminder"),
]
