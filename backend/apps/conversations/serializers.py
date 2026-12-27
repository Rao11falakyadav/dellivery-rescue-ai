from rest_framework import serializers

from .models import Conversation, Message


class MessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = Message
        fields = ["id", "sender", "content", "is_reminder", "metadata", "created_at"]


class ConversationSerializer(serializers.ModelSerializer):
    awb = serializers.CharField(source="shipment.awb", read_only=True)
    ndr_id = serializers.CharField(source="shipment.ndr_id", read_only=True)
    reason_code = serializers.CharField(source="shipment.reason_code", read_only=True)
    customer_name = serializers.CharField(source="shipment.customer_name", read_only=True)
    brand = serializers.CharField(source="shipment.brand", read_only=True)
    messages = MessageSerializer(many=True, read_only=True)

    class Meta:
        model = Conversation
        fields = [
            "id",
            "shipment",
            "awb",
            "ndr_id",
            "brand",
            "reason_code",
            "customer_name",
            "language",
            "status",
            "reminders_sent",
            "opted_out",
            "escalated_reason",
            "total_ai_cost_inr",
            "started_at",
            "updated_at",
            "messages",
        ]
