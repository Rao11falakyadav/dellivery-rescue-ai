from django.db import models

from apps.shipments.models import Shipment


class Conversation(models.Model):
    class Status(models.TextChoices):
        ACTIVE = "active", "Active (AI)"
        HUMAN_TAKEOVER = "human_takeover", "Human Takeover"
        ESCALATED = "escalated", "Escalated"
        RESOLVED = "resolved", "Resolved"
        OPTED_OUT = "opted_out", "Opted Out"
        CLOSED = "closed", "Closed"

    shipment = models.OneToOneField(
        Shipment, on_delete=models.CASCADE, related_name="conversation"
    )
    language = models.CharField(max_length=16, default="en")
    status = models.CharField(
        max_length=24, choices=Status.choices, default=Status.ACTIVE, db_index=True
    )
    reminders_sent = models.PositiveSmallIntegerField(default=0)
    opted_out = models.BooleanField(default=False, db_index=True)
    escalated_reason = models.CharField(max_length=160, blank=True, default="")
    total_ai_cost_inr = models.DecimalField(max_digits=8, decimal_places=4, default=0)
    started_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]

    def __str__(self) -> str:
        return f"Conv #{self.pk} ({self.shipment.awb}) - {self.status}"


class Message(models.Model):
    class Sender(models.TextChoices):
        CUSTOMER = "customer", "Customer"
        AGENT = "agent", "AI Agent"
        HUMAN_DESK = "human_desk", "NDR Desk"
        SYSTEM = "system", "System"

    conversation = models.ForeignKey(
        Conversation, on_delete=models.CASCADE, related_name="messages"
    )
    sender = models.CharField(max_length=16, choices=Sender.choices)
    content = models.TextField()
    is_reminder = models.BooleanField(default=False)
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at", "id"]

    def __str__(self) -> str:
        return f"[{self.sender}] {self.content[:40]}"
