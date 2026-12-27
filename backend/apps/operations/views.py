from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.conversations.models import Conversation
from apps.conversations.serializers import ConversationSerializer

from .models import EscalationActionLog


class EscalationQueueView(generics.ListAPIView):
    serializer_class = ConversationSerializer

    def get_queryset(self):
        return (
            Conversation.objects.select_related("shipment")
            .prefetch_related("messages")
            .filter(status__in=[Conversation.Status.ESCALATED, Conversation.Status.HUMAN_TAKEOVER])
        )


class TakeoverView(APIView):
    def post(self, request, pk: int):
        conversation = get_object_or_404(Conversation, pk=pk)
        actor = str(request.data.get("actor") or "ndr_desk")
        note = str(request.data.get("note") or "")
        conversation.status = Conversation.Status.HUMAN_TAKEOVER
        conversation.save(update_fields=["status", "updated_at"])
        EscalationActionLog.objects.create(
            conversation=conversation,
            action=EscalationActionLog.Action.TAKEOVER,
            actor=actor,
            note=note,
        )
        return Response({"status": conversation.status, "conversation_id": conversation.id})


class ReleaseView(APIView):
    def post(self, request, pk: int):
        conversation = get_object_or_404(Conversation, pk=pk)
        if conversation.opted_out:
            return Response(
                {"error": "Cannot release an opted-out conversation back to AI."},
                status=status.HTTP_409_CONFLICT,
            )
        actor = str(request.data.get("actor") or "ndr_desk")
        note = str(request.data.get("note") or "")
        conversation.status = Conversation.Status.ACTIVE
        conversation.save(update_fields=["status", "updated_at"])
        EscalationActionLog.objects.create(
            conversation=conversation,
            action=EscalationActionLog.Action.RELEASED,
            actor=actor,
            note=note,
        )
        return Response({"status": conversation.status, "conversation_id": conversation.id})


class ResolveView(APIView):
    def post(self, request, pk: int):
        conversation = get_object_or_404(Conversation.objects.select_related("shipment"), pk=pk)
        actor = str(request.data.get("actor") or "ndr_desk")
        note = str(request.data.get("note") or "")
        conversation.status = Conversation.Status.RESOLVED
        conversation.save(update_fields=["status", "updated_at"])
        conversation.shipment.resolved_at = timezone.now()
        conversation.shipment.save(update_fields=["resolved_at", "updated_at"])
        EscalationActionLog.objects.create(
            conversation=conversation,
            action=EscalationActionLog.Action.RESOLVED,
            actor=actor,
            note=note,
        )
        return Response({"status": conversation.status, "conversation_id": conversation.id})
