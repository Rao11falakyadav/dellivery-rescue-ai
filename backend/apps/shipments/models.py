from django.db import models


class Shipment(models.Model):
    class TMSExecutionState(models.TextChoices):
        PENDING = "pending", "Pending"
        SIMULATED = "simulated", "Simulated"
        SUBMITTED = "submitted", "Submitted"
        CONFIRMED = "confirmed", "Confirmed"
        FAILED = "failed", "Failed"

    class ReasonCode(models.TextChoices):
        CUSTOMER_NOT_REACHABLE = "CUSTOMER_NOT_REACHABLE", "Customer Not Reachable"
        ADDRESS_ISSUE = "ADDRESS_ISSUE", "Address Issue"
        FUTURE_DELIVERY_REQUESTED = "FUTURE_DELIVERY_REQUESTED", "Future Delivery Requested"
        CUSTOMER_REFUSED = "CUSTOMER_REFUSED", "Customer Refused"
        COD_NOT_READY = "COD_NOT_READY", "COD Not Ready"

    class Status(models.TextChoices):
        OPEN = "open", "Open"
        IN_PROGRESS = "in_progress", "In Progress"
        RESCHEDULED = "rescheduled", "Rescheduled"
        ADDRESS_UPDATED = "address_updated", "Address Updated"
        PREPAID_REQUESTED = "prepaid_requested", "Prepaid Requested"
        RTO_MARKED = "rto_marked", "RTO Marked"
        ESCALATED = "escalated", "Escalated"
        OPTED_OUT = "opted_out", "Opted Out"
        CLOSED = "closed", "Closed"

    class Language(models.TextChoices):
        EN = "en", "English"
        HI = "hi", "Hindi"
        HINGLISH = "hinglish", "Hinglish"
        TA = "ta", "Tamil"

    ndr_id = models.CharField(max_length=64, unique=True, db_index=True)
    awb = models.CharField(max_length=64, db_index=True)
    brand = models.CharField(max_length=120, blank=True, default="")
    reason_code = models.CharField(max_length=48, choices=ReasonCode.choices, db_index=True)
    courier_remark = models.TextField(blank=True, default="")
    attempt_no = models.PositiveSmallIntegerField(default=1)
    attempted_at = models.DateTimeField(null=True, blank=True)

    payment_mode = models.CharField(max_length=16, default="COD")
    cod_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    customer_name = models.CharField(max_length=160, blank=True, default="")
    customer_phone = models.CharField(max_length=32, blank=True, default="")
    preferred_language = models.CharField(
        max_length=16, choices=Language.choices, null=True, blank=True
    )

    address_line1 = models.CharField(max_length=255, blank=True, default="")
    address_landmark = models.CharField(max_length=255, blank=True, default="")
    address_city = models.CharField(max_length=100, blank=True, default="")
    address_pincode = models.CharField(max_length=12, blank=True, default="")

    items = models.JSONField(default=list, blank=True)
    raw_payload = models.JSONField(default=dict, blank=True)

    status = models.CharField(
        max_length=32, choices=Status.choices, default=Status.OPEN, db_index=True
    )
    opted_out = models.BooleanField(default=False, db_index=True)
    tms_execution_state = models.CharField(
        max_length=16, choices=TMSExecutionState.choices, default=TMSExecutionState.PENDING, db_index=True
    )
    tms_proposed_action = models.CharField(max_length=48, blank=True, default="")
    source = models.CharField(max_length=32, default="tms_poll")

    resolved_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-attempted_at", "-created_at"]

    def __str__(self) -> str:
        return f"{self.awb} ({self.ndr_id}) - {self.status}"
