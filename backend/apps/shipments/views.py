from django.db.models import Q
from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Shipment
from .serializers import ShipmentSerializer
from .services import import_pilot_pack_events


class ShipmentListView(generics.ListAPIView):
    serializer_class = ShipmentSerializer

    def get_queryset(self):
        qs = Shipment.objects.all()
        params = self.request.query_params
        if params.get("status"):
            qs = qs.filter(status=params["status"])
        if params.get("reason_code"):
            qs = qs.filter(reason_code=params["reason_code"])
        if params.get("language"):
            qs = qs.filter(preferred_language=params["language"])
        if params.get("awb"):
            qs = qs.filter(awb=params["awb"])
        search = params.get("search")
        if search:
            qs = qs.filter(
                Q(awb__icontains=search)
                | Q(ndr_id__icontains=search)
                | Q(brand__icontains=search)
                | Q(customer_name__icontains=search)
                | Q(address_city__icontains=search)
            )
        return qs


class ShipmentDetailView(generics.RetrieveAPIView):
    serializer_class = ShipmentSerializer
    lookup_field = "awb"

    def get_queryset(self):
        return Shipment.objects.all()


class ImportLocalPilotPackView(APIView):
    def post(self, request):
        raw_limit = request.query_params.get("limit") or request.data.get("limit")
        limit = None
        if raw_limit is not None and str(raw_limit).strip() != "":
            try:
                limit = max(1, int(raw_limit))
            except ValueError:
                return Response(
                    {"error": "'limit' must be a positive integer."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        try:
            summary = import_pilot_pack_events(limit=limit)
        except FileNotFoundError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_404_NOT_FOUND)
        return Response(summary, status=status.HTTP_200_OK)
