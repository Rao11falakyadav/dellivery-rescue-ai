from django.urls import path

from .views import ImportLocalPilotPackView, ShipmentDetailView, ShipmentListView

urlpatterns = [
    path("", ShipmentListView.as_view(), name="shipment-list"),
    path("import-local/", ImportLocalPilotPackView.as_view(), name="shipment-import-local"),
    path("<str:awb>/", ShipmentDetailView.as_view(), name="shipment-detail"),
]
