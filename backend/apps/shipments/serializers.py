from rest_framework import serializers

from .models import Shipment


class ShipmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Shipment
        fields = [
            "id",
            "ndr_id",
            "awb",
            "brand",
            "reason_code",
            "courier_remark",
            "attempt_no",
            "attempted_at",
            "payment_mode",
            "cod_amount",
            "customer_name",
            "customer_phone",
            "preferred_language",
            "address_line1",
            "address_landmark",
            "address_city",
            "address_pincode",
            "items",
            "status",
            "opted_out",
            "tms_execution_state",
            "tms_proposed_action",
            "source",
            "resolved_at",
            "created_at",
            "updated_at",
        ]
