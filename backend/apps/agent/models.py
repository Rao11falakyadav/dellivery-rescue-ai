from django.db import models

from apps.conversations.models import Conversation


class AgentActivityLog(models.Model):
    class ExecutionState(models.TextChoices):
        PENDING = "pending", "Pending"
        SIMULATED = "simulated", "Simulated"
        SUBMITTED = "submitted", "Submitted"
        CONFIRMED = "confirmed", "Confirmed"
        FAILED = "failed", "Failed"

    conversation = models.ForeignKey(
        Conversation, on_delete=models.CASCADE, related_name="agent_logs"
    )
    action = models.CharField(max_length=48, db_index=True)
    language = models.CharField(max_length=16, default="en")
    confidence = models.FloatField(default=1.0)
    redacted_input = models.TextField(blank=True, default="")
    reply_text = models.TextField(blank=True, default="")
    tool_name = models.CharField(max_length=64, blank=True, default="")
    tool_succeeded = models.BooleanField(null=True, blank=True)
    execution_state = models.CharField(
        max_length=16, choices=ExecutionState.choices, default=ExecutionState.PENDING, db_index=True
    )
    tool_error = models.TextField(blank=True, default="")
    cost_inr = models.DecimalField(max_digits=8, decimal_places=4, default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"Agent[{self.action}] Conv #{self.conversation_id}"
