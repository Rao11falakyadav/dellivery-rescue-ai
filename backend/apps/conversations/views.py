from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.agent.policies import can_send_outbound, is_stop_request, MAX_REMINDERS
from apps.shipments.models import Shipment

from .models import Conversation, Message
from .serializers import ConversationSerializer, MessageSerializer


_OPENERS = {
    "en": "Hi {name}, your delivery for order AWB {awb} ({brand}) could not be completed ({reason}). Reply to reschedule, update address, switch COD to prepaid, or send STOP to opt out.",
    "hi": "नमस्ते {name}, आपका ऑर्डर AWB {awb} ({brand}) डिलीवर नहीं हो पाया ({reason})। रीशेड्यूल, पता बदलने, ऑनलाइन भुगतान के लिए उत्तर दें, या STOP लिखकर बंद करें।",
    "hinglish": "Hi {name}, aapka order AWB {awb} ({brand}) deliver nahi ho paaya ({reason}). Reschedule, address update, prepaid payment ke liye reply karein ya STOP likhein.",
    "ta": "வணக்கம் {name}, உங்கள் ஆர்டர் AWB {awb} ({brand}) டெலிவரி செய்ய முடியவில்லை ({reason}). மீண்டும் திட்டமிட, முகவரி மாற்ற, ஆன்லைன் கட்டணம் செலுத்த அல்லது STOP அனுப்ப பதிலளிக்கவும்.",
}


class EnsureConversationView(APIView):
    """Get or create a Conversation for a shipment AWB with a multilingual opening message."""

    def post(self, request):
        awb = str(request.data.get("awb") or "").strip()
        if not awb:
            return Response({"error": "'awb' is required."}, status=status.HTTP_400_BAD_REQUEST)
        shipment = get_object_or_404(Shipment, awb=awb)
        requested_lang = str(request.data.get("language") or shipment.preferred_language or "en")
        if requested_lang not in ("en", "hi", "hinglish", "ta"):
            requested_lang = "en"

        conv, created = Conversation.objects.get_or_create(
            shipment=shipment,
            defaults={"language": requested_lang},
        )
        if created:
            opener = _OPENERS.get(conv.language, _OPENERS["en"]).format(
                name=shipment.customer_name or "Customer",
                awb=shipment.awb,
                brand=shipment.brand or "your order",
                reason=shipment.reason_code.replace("_", " ").lower(),
            )
            Message.objects.create(
                conversation=conv,
                sender=Message.Sender.AGENT,
                content=opener,
                metadata={"action": "greeting"},
            )
        serializer = ConversationSerializer(
            Conversation.objects.select_related("shipment").prefetch_related("messages").get(pk=conv.pk)
        )
        return Response(serializer.data, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


class ConversationListView(generics.ListAPIView):
    serializer_class = ConversationSerializer

    def get_queryset(self):
        qs = Conversation.objects.select_related("shipment").prefetch_related("messages")
        params = self.request.query_params
        if params.get("status"):
            qs = qs.filter(status=params["status"])
        if params.get("language"):
            qs = qs.filter(language=params["language"])
        if params.get("opted_out") in ("true", "false"):
            qs = qs.filter(opted_out=params["opted_out"] == "true")
        if params.get("escalated") == "true":
            qs = qs.filter(status=Conversation.Status.ESCALATED)
        return qs


class ConversationDetailView(generics.RetrieveAPIView):
    serializer_class = ConversationSerializer
    queryset = Conversation.objects.select_related("shipment").prefetch_related("messages")


class ConversationMessageCreateView(APIView):
    """Append a customer or human desk message to a conversation."""

    def post(self, request, pk: int):
        conversation = get_object_or_404(Conversation.objects.select_related("shipment"), pk=pk)
        sender = str(request.data.get("sender") or Message.Sender.CUSTOMER)
        content = str(request.data.get("content") or "").strip()

        if sender not in Message.Sender.values:
            return Response({"error": "Invalid sender."}, status=status.HTTP_400_BAD_REQUEST)
        if not content:
            return Response({"error": "Message content cannot be empty."}, status=status.HTTP_400_BAD_REQUEST)

        # Enforce STOP opt-out: never send outbound messages to opted-out customers
        if sender in (Message.Sender.AGENT, Message.Sender.HUMAN_DESK) and not can_send_outbound(conversation):
            return Response(
                {"error": "Customer has opted out (STOP). No outbound messages are allowed."},
                status=status.HTTP_409_CONFLICT,
            )

        msg = Message.objects.create(
            conversation=conversation,
            sender=sender,
            content=content,
            metadata=request.data.get("metadata") or {},
        )

        # Immediately mark local opt-out if customer sends STOP
        if sender == Message.Sender.CUSTOMER and is_stop_request(content):
            conversation.opted_out = True
            conversation.status = Conversation.Status.OPTED_OUT
            conversation.shipment.opted_out = True
            conversation.shipment.status = conversation.shipment.Status.OPTED_OUT
            conversation.shipment.save(update_fields=["opted_out", "status", "updated_at"])
            conversation.save(update_fields=["opted_out", "status", "updated_at"])

        return Response(MessageSerializer(msg).data, status=status.HTTP_201_CREATED)


class ConversationReminderView(APIView):
    """Send at most one reminder; escalate to ops if already sent."""

    REMINDERS = {
        "en": "Hi, just a quick reminder about your delivery. Please reply to reschedule, update your address, or pay online.",
        "hi": "नमस्ते, आपकी डिलीवरी के बारे में एक रिमाइंडर है। कृपया रीशेड्यूल, पता बदलने या ऑनलाइन भुगतान के लिए उत्तर दें।",
        "hinglish": "Hi, aapki delivery ke baare mein ek reminder hai. Please reschedule, address update ya online payment ke liye reply karein.",
        "ta": "வணக்கம், உங்கள் டெலிவரி பற்றிய ஒரு நினைவூட்டல். மீண்டும் திட்டமிட, முகவரியைப் புதுப்பிக்க அல்லது ஆன்லைனில் செலுத்த பதிலளிக்கவும்.",
    }

    def post(self, request, pk: int):
        conversation = get_object_or_404(Conversation.objects.select_related("shipment"), pk=pk)
        if not can_send_outbound(conversation):
            return Response(
                {"error": "Customer has opted out (STOP). Reminder blocked."},
                status=status.HTTP_409_CONFLICT,
            )
        if conversation.reminders_sent >= MAX_REMINDERS:
            conversation.status = Conversation.Status.ESCALATED
            conversation.escalated_reason = "No reply after 1 reminder"
            conversation.save(update_fields=["status", "escalated_reason", "updated_at"])
            return Response(
                {
                    "sent": False,
                    "escalated": True,
                    "reason": "Reminder cap (1) reached. Handed off to NDR desk.",
                },
                status=status.HTTP_200_OK,
            )

        text = self.REMINDERS.get(conversation.language, self.REMINDERS["en"])
        msg = Message.objects.create(
            conversation=conversation,
            sender=Message.Sender.AGENT,
            content=text,
            is_reminder=True,
        )
        conversation.reminders_sent += 1
        conversation.save(update_fields=["reminders_sent", "updated_at"])
        return Response(
            {"sent": True, "reminders_sent": conversation.reminders_sent, "message": MessageSerializer(msg).data},
            status=status.HTTP_201_CREATED,
        )
