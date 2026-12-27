from rest_framework import serializers

from .models import EscalationActionLog


class EscalationActionLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = EscalationActionLog
        fields = ["id", "conversation", "action", "actor", "note", "created_at"]
