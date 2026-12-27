from django.db import models


class TMSCallLog(models.Model):
    method = models.CharField(max_length=10)
    path = models.CharField(max_length=255)
    status_code = models.IntegerField(null=True, blank=True)
    idempotency_key = models.CharField(max_length=128, blank=True, default="", db_index=True)
    attempt_count = models.PositiveSmallIntegerField(default=1)
    latency_ms = models.IntegerField(null=True, blank=True)
    succeeded = models.BooleanField(default=False)
    error_message = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.method} {self.path} -> {self.status_code}"
