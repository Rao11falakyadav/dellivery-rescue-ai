from django.db import models

from apps.conversations.models import Conversation


class EscalationActionLog(models.Model):
    class Action(models.TextChoices):
        ESCALATED = "escalated", "Escalated"
        TAKEOVER = "takeover", "Human Takeover"
        RELEASED = "released", "Released to AI"
        RESOLVED = "resolved", "Resolved"

    conversation = models.ForeignKey(
        Conversation, on_delete=models.CASCADE, related_name="ops_logs"
    )
    action = models.CharField(max_length=24, choices=Action.choices)
    actor = models.CharField(max_length=120, default="ndr_desk")
    note = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.action} on Conv #{self.conversation_id} by {self.actor}"
