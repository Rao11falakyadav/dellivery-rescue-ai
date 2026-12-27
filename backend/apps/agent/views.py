from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.conversations.models import Conversation

from .models import AgentActivityLog
from .orchestrator import process_conversation_turn
from .serializers import AgentActivityLogSerializer


class ProcessConversationView(APIView):
    def post(self, request, conversation_id: int):
        conversation = get_object_or_404(Conversation.objects.select_related("shipment"), pk=conversation_id)
        execute_tms = bool(request.data.get("execute_tms", False))
        result = process_conversation_turn(conversation, execute_tms=execute_tms)
        http_status = status.HTTP_200_OK if result.get("processed") else status.HTTP_409_CONFLICT
        return Response(result, status=http_status)


class AgentActivityListView(generics.ListAPIView):
    serializer_class = AgentActivityLogSerializer
    queryset = AgentActivityLog.objects.select_related("conversation__shipment")
