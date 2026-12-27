from statistics import median

from django.db.models import Sum
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.conversations.models import Conversation
from apps.shipments.models import Shipment

RESCUED_STATUSES = [
    Shipment.Status.RESCHEDULED,
    Shipment.Status.ADDRESS_UPDATED,
    Shipment.Status.PREPAID_REQUESTED,
]


class AnalyticsSummaryView(APIView):
    """Live database KPIs aligned with client_brief.md (RTO savings INR 150-200 each)."""

    def get(self, _request):
        total_ndrs = Shipment.objects.count()
        rescued_count = Shipment.objects.filter(status__in=RESCUED_STATUSES).count()
        rto_count = Shipment.objects.filter(status=Shipment.Status.RTO_MARKED).count()
        opted_out_count = Shipment.objects.filter(opted_out=True).count()
        escalated_count = Conversation.objects.filter(status=Conversation.Status.ESCALATED).count()
        takeover_count = Conversation.objects.filter(status=Conversation.Status.HUMAN_TAKEOVER).count()

        resolution_minutes = []
        for s in Shipment.objects.filter(resolved_at__isnull=False, attempted_at__isnull=False).only(
            "resolved_at", "attempted_at"
        ):
            delta = (s.resolved_at - s.attempted_at).total_seconds() / 60.0
            if delta >= 0:
                resolution_minutes.append(delta)

        total_ai_cost = float(
            Conversation.objects.aggregate(total=Sum("total_ai_cost_inr"))["total"] or 0.0
        )
        cost_per_rescued = round(total_ai_cost / rescued_count, 2) if rescued_count else 0.0

        return Response(
            {
                "total_ndrs": total_ndrs,
                "rescued_shipments": rescued_count,
                "rto_shipments": rto_count,
                "opted_out_customers": opted_out_count,
                "escalated_conversations": escalated_count,
                "human_takeover_conversations": takeover_count,
                "rto_rate_pct": round((rto_count / total_ndrs) * 100, 2) if total_ndrs else 0.0,
                "rescue_rate_pct": round((rescued_count / total_ndrs) * 100, 2) if total_ndrs else 0.0,
                "estimated_savings_min_inr": rescued_count * 150,
                "estimated_savings_max_inr": rescued_count * 200,
                "median_resolution_minutes": round(median(resolution_minutes), 1)
                if resolution_minutes
                else None,
                "total_ai_cost_inr": round(total_ai_cost, 2),
                "cost_per_rescued_shipment_inr": cost_per_rescued,
                "cost_target_inr": 10.0,
            }
        )
