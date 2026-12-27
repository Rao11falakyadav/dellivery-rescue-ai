from rest_framework import serializers

from .models import TMSCallLog


class TMSCallLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = TMSCallLog
        fields = [
            "id",
            "method",
            "path",
            "status_code",
            "idempotency_key",
            "attempt_count",
            "latency_ms",
            "succeeded",
            "error_message",
            "created_at",
        ]
