from rest_framework import serializers

from .models import AgentActivityLog


class AgentActivityLogSerializer(serializers.ModelSerializer):
    awb = serializers.CharField(source="conversation.shipment.awb", read_only=True)

    class Meta:
        model = AgentActivityLog
        fields = [
            "id",
            "conversation",
            "awb",
            "action",
            "language",
            "confidence",
            "redacted_input",
            "reply_text",
            "tool_name",
            "tool_succeeded",
            "execution_state",
            "tool_error",
            "cost_inr",
            "created_at",
        ]
