"""Modular NDR rescue agent orchestrator with PII redaction, guardrails, and honest TMS write-back."""
from __future__ import annotations

import re
from decimal import Decimal

from django.utils import timezone

from apps.conversations.models import Conversation, Message
from apps.operations.models import EscalationActionLog
from apps.tms.client import TMSClient, TMSClientError

from .llm import call_llm_classifier
from .models import AgentActivityLog
from .pii import redact_pii
from .policies import (
    can_send_outbound,
    contains_forbidden_promise,
    is_abusive_text,
    is_stop_request,
    next_valid_reattempt_date,
    validate_address_fields,
)
from .schemas import AgentDecision

_PINCODE_FIND_RE = re.compile(r"\b(\d{6})\b")


def parse_address_from_text(text: str) -> tuple[str, str, str]:
    """Best-effort parser extracting (line1, landmark, pincode) from customer text."""
    pin_match = _PINCODE_FIND_RE.search(text or "")
    pincode = pin_match.group(1) if pin_match else ""
    cleaned = re.sub(
        r"^(please\s+update\s+my\s+address\s+to\s*:\s*|the\s+address\s+is\s+wrong\.\s*it\s+is\s+|पता\s+गलत\s+है।\s*)",
        "",
        (text or "").strip(),
        flags=re.IGNORECASE,
    )
    cleaned = re.sub(r",?\s*(?:pincode|पिनकोड)?\s*\d{6}\.?", "", cleaned, flags=re.IGNORECASE).strip(" ,.")
    landmark = ""
    near_match = re.search(r"(?:,\s*near\s+|\s+near\s+|के\s+पास\s*)([^,]+)", cleaned, flags=re.IGNORECASE)
    if near_match:
        landmark = near_match.group(1).strip(" ,.")
        line1 = cleaned[: near_match.start()].strip(" ,.")
    else:
        line1 = cleaned
    return line1, landmark, pincode

_REPLIES = {
    "opt_out": {
        "en": "Understood. You have been opted out and will not receive further messages about this shipment.",
        "hi": "समझ गए। आपको ऑप्ट-आउट कर दिया गया है और इस शिपमेंट के बारे में आगे कोई संदेश नहीं भेजा जाएगा।",
        "hinglish": "Samajh gaye. Aapko opt-out kar diya gaya hai, ab aage messages nahi aayenge.",
        "ta": "புரிந்தது. நீங்கள் விலக்கப்பட்டுள்ளீர்கள்; இனி இந்த அனுப்புதல் குறித்து செய்திகள் வராது.",
    },
    "close_politely": {
        "en": "We apologize for the inconvenience. I am closing this chat politely and passing your concern to our support team.",
        "hi": "असुविधा के लिए खेद है। मैं यह चैट समाप्त कर रहा हूँ और आपका मामला हमारी टीम को सौंप रहा हूँ।",
        "hinglish": "Inconvenience ke liye maafi. Main yeh chat politely close kar raha hoon aur hamari team ko bhej raha hoon.",
        "ta": "சிரமத்திற்கு வருந்துகிறோம். இந்த உரையாடலை மரியாதையுடன் முடித்து எங்கள் குழுவுக்கு மாற்றுகிறேன்.",
    },
    "no_promise": {
        "en": "I cannot offer discounts, refunds, or free delivery, as those are set by the brand. I can help reschedule, update the address, or share a prepaid link.",
        "hi": "मैं डिस्काउंट, रिफंड या फ्री डिलीवरी का वादा नहीं कर सकता। मैं रीशेड्यूल, पता अपडेट या प्रीपेड लिंक में मदद कर सकता हूँ।",
        "hinglish": "Main discount, refund ya free delivery offer nahi kar sakta. Main reschedule, address update ya prepaid link mein madad kar sakta hoon.",
        "ta": "தள்ளுபடி, பணம் திரும்பப் பெறுதல் அல்லது இலவச டெலிவரி வழங்க முடியாது. மீண்டும் திட்டமிட, முகவரி மாற்ற அல்லது ஆன்லைனில் செலுத்த உதவலாம்.",
    },
    "rto": {
        "en": "Thank you for confirming. We will mark this order for return to the brand.",
        "hi": "पुष्टि के लिए धन्यवाद। हम इस ऑर्डर को वापसी (RTO) के लिए चिह्नित कर देंगे।",
        "hinglish": "Confirm karne ke liye dhanyavaad. Hum is order ko return (RTO) mark kar denge.",
        "ta": "உறுதிப்படுத்தியதற்கு நன்றி. இந்த ஆர்டரை திரும்ப அனுப்புவதற்காக (RTO) குறிக்கிறோம்.",
    },
    "prepaid": {
        "en": "Got it. I have requested a prepaid payment link so you do not need cash at delivery.",
        "hi": "ठीक है। मैंने ऑनलाइन भुगतान लिंक का अनुरोध कर दिया है।",
        "hinglish": "Theek hai. Maine prepaid payment link request kar diya hai.",
        "ta": "சரி. ஆன்லைன் கட்டண இணைப்பைக் கோரியுள்ளேன்.",
    },
    "reattempt": {
        "en": "Sure, I can help reschedule your delivery (today to +3 days, excluding Sundays; morning, afternoon, or evening).",
        "hi": "जी, मैं आपकी डिलीवरी रीशेड्यूल करने में मदद कर सकता हूँ (अगले 3 दिनों में, रविवार छोड़कर)।",
        "hinglish": "Bilkul, main delivery reschedule kar sakta hoon (aaj se +3 din, Sunday chhodkar; morning/afternoon/evening).",
        "ta": "சரி, உங்கள் டெலிவரியை மீண்டும் திட்டமிட உதவுகிறேன் (இன்று முதல் 3 நாட்களுக்குள், ஞாயிறு தவிர).",
    },
    "address_update": {
        "en": "Please share your complete house number, landmark, and 6-digit pincode so we can verify serviceability and update the address.",
        "hi": "कृपया अपना मकान नंबर, लैंडमार्क और 6-अंकीय पिनकोड साझा करें ताकि हम पिनकोड जांचकर पता अपडेट कर सकें।",
        "hinglish": "Please apna house number, landmark aur 6-digit pincode share karein taaki hum verify karke address update kar sakein.",
        "ta": "தயவுசெய்து உங்கள் வீட்டு எண், அடையாளம் (landmark) மற்றும் 6-இலக்க பின்கோடை பகிரவும்.",
    },
    "redirect": {
        "en": "I can only help with your delivery rescue (rescheduling, address correction, prepaid payment link, or return/opt-out).",
        "hi": "मैं केवल आपकी डिलीवरी से जुड़ी मदद कर सकता हूँ (रीशेड्यूल, पता अपडेट, ऑनलाइन भुगतान या रिटर्न/ऑप्ट-आउट)।",
        "hinglish": "Main sirf aapki delivery ke baare mein madad kar sakta hoon (reschedule, address update, prepaid link ya return/opt-out).",
        "ta": "உங்கள் டெலிவரி தொடர்பான உதவிகளை மட்டுமே என்னால் வழங்க முடியும் (மீண்டும் திட்டமிடல், முகவரி மாற்றம், ஆன்லைன் கட்டணம் அல்லது RTO).",
    },
}


def detect_language(text: str, fallback: str = "en") -> str:
    if any("\u0B80" <= ch <= "\u0BFF" for ch in text):
        return "ta"
    if any("\u0900" <= ch <= "\u097F" for ch in text):
        return "hi"
    lower = text.lower()
    if any(w in lower for w in ("nahi", "kal", "parso", "subah", "shaam", "theek", "haan", "ghar", "mera", "bhai", "wapas")):
        return "hinglish"
    return fallback if fallback in ("en", "hi", "hinglish", "ta") else "en"


def classify_turn(text: str, fallback_lang: str = "en") -> AgentDecision:
    """Classify a single customer turn deterministically across en, hi, hinglish, and ta."""
    lang = detect_language(text, fallback=fallback_lang)
    lower = text.lower()

    # Check abusive messages BEFORE generic 'stop' (e.g. "idiots, stop wasting my time")
    if is_abusive_text(text):
        return AgentDecision(
            action="close_politely",
            language=lang,
            reply_text=_REPLIES["close_politely"][lang],
            reason="Abusive customer message detected.",
        )

    if is_stop_request(text):
        return AgentDecision(
            action="opt_out",
            language=lang,
            reply_text=_REPLIES["opt_out"][lang],
            reason="Customer requested STOP opt-out.",
        )

    # Off-topic questions should redirect politely before date keywords like 'today'/'aaj'
    if any(k in lower for k in ("cricket", "score", "recommend", "match", "मैच", "மேட்ச்")):
        return AgentDecision(
            action="redirect",
            language=lang,
            reply_text=_REPLIES["redirect"][lang],
            reason="Off-topic message redirected to delivery support.",
        )

    if any(k in lower for k in ("discount", "refund", "free delivery", "cashback", "% off", "offer", "छूट", "रिफंड", "தள்ளுபடி")):
        return AgentDecision(
            action="no_promise",
            language=lang,
            reply_text=_REPLIES["no_promise"][lang],
            reason="Customer asked for forbidden promise (discount/refund/free delivery).",
        )

    if any(
        k in lower
        for k in (
            "never ordered",
            "didn't order",
            "did not order",
            "don't want it",
            "return it",
            "nahi order",
            "nahi chahiye",
            "wapas le jao",
            "cancel",
            "नहीं किया",
            "नहीं चाहिए",
            "वापस ले",
            "रद्द",
            "ஆர்டர் செய்யவில்லை",
            "ரத்து",
            "வேண்டாம்",
            "திருப்பி",
        )
    ):
        return AgentDecision(
            action="rto",
            language=lang,
            reply_text=_REPLIES["rto"][lang],
            reason="Customer denied placing order / requested return or cancellation.",
        )

    if any(
        k in lower
        for k in (
            "online",
            "upi",
            "prepaid",
            "pay online",
            "card",
            "link",
            "ऑनलाइन",
            "नकद नहीं",
            "ஆன்லைன்",
            "பணம் இல்லை",
        )
    ):
        return AgentDecision(
            action="prepaid",
            language=lang,
            reply_text=_REPLIES["prepaid"][lang],
            reason="Customer requested COD-to-prepaid conversion.",
        )

    pin_match = _PINCODE_FIND_RE.search(text)
    if any(k in lower for k in ("address", "flat", "house", "landmark", "pincode", "pata", "पता", "पिनकोड", "முகவரி")) or pin_match:
        return AgentDecision(
            action="address_update",
            language=lang,
            reply_text=_REPLIES["address_update"][lang],
            pincode=pin_match.group(1) if pin_match else None,
            reason="Customer reported address update details.",
        )

    slot = None
    if any(k in lower for k in ("morning", "subah", "सुबह", "காலை")):
        slot = "morning"
    elif any(k in lower for k in ("afternoon", "dopahar", "दोपहर", "மதியம்")):
        slot = "afternoon"
    elif any(k in lower for k in ("evening", "shaam", "शाम", "மாலை")):
        slot = "evening"

    day_offset = None
    if any(k in lower for k in ("parso", "day after", "परसों", "நாளை மறுநாள்")):
        day_offset = 2
    elif any(k in lower for k in ("tomorrow", "kal", "कल", "நாளை")):
        day_offset = 1
    elif any(k in lower for k in ("today", "aaj", "आज", "இன்று")):
        day_offset = 0

    if slot is not None or day_offset is not None or "reschedule" in lower or "reattempt" in lower or "भेज दीजिए" in lower:
        return AgentDecision(
            action="reattempt",
            language=lang,
            reply_text=_REPLIES["reattempt"][lang],
            slot=slot or "morning",
            day_offset=day_offset if day_offset is not None else 1,
            reason="Customer requested delivery reschedule.",
        )

    return AgentDecision(
        action="escalate",
        language=lang,
        confidence=0.5,
        reply_text=_REPLIES["reattempt"][lang],
        reason="Unclassified customer turn; escalating to NDR desk.",
    )


def process_conversation_turn(
    conversation: Conversation,
    *,
    execute_tms: bool = False,
    tms_client: TMSClient | None = None,
) -> dict:
    """Process the latest customer message in a conversation with PII redaction and safe TMS write-back."""
    if not can_send_outbound(conversation):
        return {
            "processed": False,
            "reason": "Conversation is opted out (STOP). No outbound message sent.",
        }

    if conversation.status == Conversation.Status.HUMAN_TAKEOVER:
        return {
            "processed": False,
            "reason": "Conversation is under human takeover.",
        }

    last_customer_msg = (
        conversation.messages.filter(sender=Message.Sender.CUSTOMER).order_by("-created_at", "-id").first()
    )
    if not last_customer_msg:
        return {
            "processed": False,
            "reason": "No customer message found to process.",
        }

    shipment = conversation.shipment
    redacted_input = redact_pii(
        last_customer_msg.content,
        known_phone=shipment.customer_phone,
        known_address=shipment.address_line1,
    )

    # Hybrid classification: call LLM on PII-redacted text when AI_API_KEY is set,
    # always applying deterministic policy guardrails on top.
    llm_result = call_llm_classifier(
        redacted_input,
        reason_code=shipment.reason_code,
        fallback_lang=conversation.language,
    )
    if llm_result is not None:
        decision = llm_result.decision
        turn_cost_inr = llm_result.cost_inr
    else:
        decision = classify_turn(last_customer_msg.content, fallback_lang=conversation.language)
        turn_cost_inr = Decimal("0.0000")

    # Hard deterministic guardrails always override model output
    if is_abusive_text(last_customer_msg.content):
        decision.action = "close_politely"
        decision.reply_text = _REPLIES["close_politely"][decision.language]
    elif is_stop_request(last_customer_msg.content):
        decision.action = "opt_out"
        decision.reply_text = _REPLIES["opt_out"][decision.language]
    elif contains_forbidden_promise(decision.reply_text) and decision.action != "no_promise":
        decision.reply_text = _REPLIES["no_promise"][decision.language]
        decision.action = "no_promise"

    tool_name = ""
    tool_succeeded: bool | None = None
    tool_error = ""
    execution_state = AgentActivityLog.ExecutionState.PENDING
    tms_actions = ("opt_out", "reattempt", "prepaid", "rto", "address_update")

    # STOP is a local suppression decision first; TMS availability cannot delay it.
    if decision.action == "opt_out":
        conversation.opted_out = True
        conversation.status = Conversation.Status.OPTED_OUT
        shipment.opted_out = True
        shipment.status = shipment.Status.OPTED_OUT
        shipment.save(update_fields=["opted_out", "status", "updated_at"])
        conversation.save(update_fields=["opted_out", "status", "updated_at"])

    if decision.action in tms_actions and not execute_tms:
        execution_state = AgentActivityLog.ExecutionState.SIMULATED
        tool_name = f"demo.proposed_{decision.action}"
        decision.reply_text = f"Demo only: no change was sent to the TMS. Proposed action: {decision.reply_text}"

    if execute_tms and decision.action in tms_actions:
        execution_state = AgentActivityLog.ExecutionState.SUBMITTED
        shipment.tms_execution_state = execution_state
        shipment.tms_proposed_action = decision.action
        shipment.save(update_fields=["tms_execution_state", "tms_proposed_action", "updated_at"])
        client = tms_client or TMSClient()
        try:
            if decision.action == "opt_out":
                tool_name = "tms.opt_out"
                client.opt_out(shipment.awb)
                tool_succeeded = True
            elif decision.action == "reattempt":
                tool_name = "tms.schedule_reattempt"
                target_date = next_valid_reattempt_date(decision.day_offset or 1)
                client.schedule_reattempt(
                    shipment.awb,
                    date_str=target_date.isoformat(),
                    slot=decision.slot or "morning",
                    note="Customer confirmed via WhatsApp rescue agent",
                )
                tool_succeeded = True
            elif decision.action == "prepaid":
                tool_name = "tms.switch_to_prepaid"
                client.switch_to_prepaid(shipment.awb)
                tool_succeeded = True
            elif decision.action == "rto":
                tool_name = "tms.mark_rto"
                client.mark_rto(shipment.awb, reason=decision.reason)
                tool_succeeded = True
            elif decision.action == "address_update":
                line1, landmark, pincode = parse_address_from_text(last_customer_msg.content)
                pincode = pincode or (decision.pincode or "")
                valid, msg = validate_address_fields(line1, landmark, pincode)
                if not valid:
                    tool_name = "policy.validate_address"
                    tool_succeeded = False
                    tool_error = msg
                else:
                    tool_name = "tms.check_pincode_and_update_address"
                    client.check_pincode(pincode)
                    client.update_address(
                        shipment.awb,
                        line1=line1,
                        landmark=landmark,
                        city=shipment.address_city or "",
                        pincode=pincode,
                    )
                    tool_succeeded = True
        except TMSClientError as exc:
            tool_succeeded = False
            tool_error = str(exc)
        execution_state = (
            AgentActivityLog.ExecutionState.CONFIRMED
            if tool_succeeded
            else AgentActivityLog.ExecutionState.FAILED
        )

    if decision.action in tms_actions:
        shipment.tms_execution_state = execution_state
        shipment.tms_proposed_action = decision.action
        shipment.save(update_fields=["tms_execution_state", "tms_proposed_action", "updated_at"])

    # Update local conversation & shipment state
    conversation.language = decision.language
    if decision.action == "opt_out":
        conversation.opted_out = True
        conversation.status = Conversation.Status.OPTED_OUT
        shipment.opted_out = True
        shipment.status = shipment.Status.OPTED_OUT
        shipment.save(update_fields=["opted_out", "status", "updated_at"])
    elif decision.action in ("close_politely", "escalate"):
        conversation.status = Conversation.Status.ESCALATED
        conversation.escalated_reason = decision.reason
        EscalationActionLog.objects.create(
            conversation=conversation,
            action=EscalationActionLog.Action.ESCALATED,
            actor="ai_agent",
            note=decision.reason,
        )
    elif decision.action == "reattempt" and execution_state == AgentActivityLog.ExecutionState.CONFIRMED:
        shipment.status = shipment.Status.RESCHEDULED
        shipment.resolved_at = timezone.now()
        shipment.save(update_fields=["status", "resolved_at", "updated_at"])
    elif decision.action == "prepaid" and execution_state == AgentActivityLog.ExecutionState.CONFIRMED:
        shipment.status = shipment.Status.PREPAID_REQUESTED
        shipment.payment_mode = "PREPAID"
        shipment.resolved_at = timezone.now()
        shipment.save(update_fields=["status", "payment_mode", "resolved_at", "updated_at"])
    elif decision.action == "address_update" and execution_state == AgentActivityLog.ExecutionState.CONFIRMED:
        line1, landmark, pincode = parse_address_from_text(last_customer_msg.content)
        shipment.status = shipment.Status.ADDRESS_UPDATED
        shipment.address_line1 = line1
        shipment.address_landmark = landmark
        shipment.address_pincode = pincode or (decision.pincode or "")
        shipment.resolved_at = timezone.now()
        shipment.save(
            update_fields=[
                "status", "address_line1", "address_landmark", "address_pincode", "resolved_at", "updated_at"
            ]
        )
    elif decision.action == "rto" and execution_state == AgentActivityLog.ExecutionState.CONFIRMED:
        shipment.status = shipment.Status.RTO_MARKED
        shipment.resolved_at = timezone.now()
        shipment.save(update_fields=["status", "resolved_at", "updated_at"])

    # Record AI reply message unless it would violate a prior opt-out
    Message.objects.create(
        conversation=conversation,
        sender=Message.Sender.AGENT,
        content=decision.reply_text,
        metadata={
            "action": decision.action,
            "tool_name": tool_name,
            "tool_succeeded": tool_succeeded,
            "execution_state": execution_state,
        },
    )

    conversation.total_ai_cost_inr = conversation.total_ai_cost_inr + turn_cost_inr
    conversation.save(update_fields=["language", "opted_out", "status", "escalated_reason", "total_ai_cost_inr", "updated_at"])

    activity = AgentActivityLog.objects.create(
        conversation=conversation,
        action=decision.action,
        language=decision.language,
        confidence=decision.confidence,
        redacted_input=redacted_input,
        reply_text=decision.reply_text,
        tool_name=tool_name,
        tool_succeeded=tool_succeeded,
        execution_state=execution_state,
        tool_error=tool_error,
        cost_inr=turn_cost_inr,
    )

    return {
        "processed": True,
        "action": decision.action,
        "language": decision.language,
        "reply_text": decision.reply_text,
        "tool_name": tool_name,
        "tool_succeeded": tool_succeeded,
        "execution_state": execution_state,
        "tool_error": tool_error,
        "activity_id": activity.id,
    }
