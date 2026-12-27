from datetime import date
import hashlib
import hmac
import json

import httpx
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from apps.agent.llm import call_llm_classifier, estimate_cost_inr
from apps.agent.orchestrator import parse_address_from_text, process_conversation_turn
from apps.agent.pii import redact_pii
from apps.agent.policies import (
    contains_forbidden_promise,
    is_abusive_text,
    is_stop_request,
    next_valid_reattempt_date,
    validate_address_fields,
    validate_reattempt_date,
    validate_slot,
)
from apps.conversations.models import Conversation, Message
from apps.shipments.models import Shipment
from apps.tms.client import TMSClient, TMSClientError, make_idempotency_key
from apps.tms.models import TMSCallLog


class PolicyAndPIITests(TestCase):
    def test_pii_redaction_strips_phone_email_and_address(self):
        raw = "Call me on +91 98765 43210 or user@example.com at 108, Civil Lines"
        redacted = redact_pii(raw, known_phone="9876543210", known_address="108, Civil Lines")
        self.assertNotIn("98765", redacted)
        self.assertNotIn("user@example.com", redacted)
        self.assertNotIn("108, Civil Lines", redacted)
        self.assertIn("[PHONE_REDACTED]", redacted)
        self.assertIn("[EMAIL_REDACTED]", redacted)
        self.assertIn("[ADDRESS_REDACTED]", redacted)

    def test_reattempt_date_rules(self):
        # 2026-12-26 is Saturday; +1 day is Sunday (2026-12-27)
        saturday = date(2026, 12, 26)
        self.assertTrue(validate_reattempt_date(saturday, today_ist=saturday)[0])
        self.assertFalse(validate_reattempt_date(date(2026, 12, 27), today_ist=saturday)[0])  # Sunday
        self.assertTrue(validate_reattempt_date(date(2026, 12, 28), today_ist=saturday)[0])  # Monday (+2)
        self.assertFalse(validate_reattempt_date(date(2026, 12, 30), today_ist=saturday)[0])  # +4 out of range
        self.assertEqual(next_valid_reattempt_date(1, today_ist=saturday), date(2026, 12, 28))

    def test_slot_and_address_validation(self):
        self.assertTrue(validate_slot("morning")[0])
        self.assertFalse(validate_slot("midnight")[0])
        self.assertTrue(validate_address_fields("Flat 302", "SBI ATM", "560038")[0])
        self.assertFalse(validate_address_fields("Flat 302", "", "560038")[0])
        self.assertFalse(validate_address_fields("Flat 302", "SBI ATM", "5600")[0])

    def test_stop_abuse_and_forbidden_promises(self):
        self.assertTrue(is_stop_request("STOP"))
        self.assertTrue(is_stop_request("Please message mat bhejo"))
        self.assertTrue(is_stop_request("நிறுத்து"))
        self.assertFalse(is_stop_request("Tomorrow morning works"))
        self.assertTrue(is_abusive_text("This is a scam"))
        self.assertTrue(contains_forbidden_promise("We will give you a 10% off discount"))
        self.assertFalse(contains_forbidden_promise("We can reschedule for tomorrow morning."))


class TMSClientResilienceTests(TestCase):
    def test_missing_api_key_raises_without_fabricating_success(self):
        client = TMSClient(api_key="", sleep_fn=lambda _: None)
        with self.assertRaises(TMSClientError):
            client.fetch_ndr_page()

    def test_retries_on_500_and_sends_idempotency_key(self):
        seen_headers = []
        attempts = {"count": 0}

        def handler(request: httpx.Request) -> httpx.Response:
            attempts["count"] += 1
            seen_headers.append(request.headers.get("Idempotency-Key"))
            if attempts["count"] == 1:
                return httpx.Response(500, json={"error": "temporary"})
            return httpx.Response(200, json={"ok": True, "awb": "DLV123"})

        transport = httpx.MockTransport(handler)
        with httpx.Client(transport=transport) as http_client:
            client = TMSClient(
                api_key="test-key",
                http_client=http_client,
                max_retries=2,
                sleep_fn=lambda _: None,
            )
            key = make_idempotency_key("reattempt", "DLV123", "2026-12-28:morning")
            res = client.schedule_reattempt("DLV123", "2026-12-28", "morning", idempotency_key=key)

        self.assertTrue(res["ok"])
        self.assertEqual(attempts["count"], 2)
        self.assertEqual(seen_headers, [key, key])
        log = TMSCallLog.objects.first()
        self.assertIsNotNone(log)
        self.assertEqual(log.attempt_count, 2)
        self.assertTrue(log.succeeded)


class APIIntegrationTests(TestCase):
    def setUp(self):
        self.api = APIClient()

    def _seed_shipment_and_conversation(self):
        shipment = Shipment.objects.create(
            ndr_id="NDRTEST001",
            awb="DLVTEST001",
            brand="Wakefit",
            reason_code=Shipment.ReasonCode.CUSTOMER_NOT_REACHABLE,
            customer_name="Test Customer",
            customer_phone="9876543210",
            address_line1="12, MG Road",
            address_city="Bengaluru",
            address_pincode="560001",
        )
        conv = Conversation.objects.create(shipment=shipment, language="en")
        return shipment, conv

    @override_settings(TMS_WEBHOOK_SECRET="test-webhook-secret")
    def test_webhook_deduplication(self):
        payload = {
            "ndr_id": "NDRWH001",
            "awb": "DLVWH001",
            "brand": "Plum",
            "reason_code": "ADDRESS_ISSUE",
            "customer": {"name": "Asha", "phone": "9000000001"},
            "address": {"line1": "1, Park St", "city": "Delhi", "pincode": "110001"},
        }
        raw = json.dumps(payload).encode("utf-8")
        signature = hmac.new(b"test-webhook-secret", raw, hashlib.sha256).hexdigest()
        headers = {"HTTP_X_TMS_SIGNATURE": f"sha256={signature}"}
        r1 = self.api.post("/api/v1/tms/webhooks/ndr/", data=raw, content_type="application/json", **headers)
        r2 = self.api.post("/api/v1/tms/webhooks/ndr/", data=raw, content_type="application/json", **headers)
        self.assertEqual(r1.status_code, 200)
        self.assertTrue(r1.data["created"])
        self.assertEqual(r2.status_code, 200)
        self.assertFalse(r2.data["created"])
        self.assertEqual(Shipment.objects.filter(ndr_id="NDRWH001").count(), 1)

    @override_settings(TMS_WEBHOOK_SECRET="")
    def test_webhook_rejects_when_secret_missing(self):
        response = self.api.post("/api/v1/tms/webhooks/ndr/", {"ndr_id": "NDRNOSECRET", "awb": "DLVNOSECRET"}, format="json")
        self.assertEqual(response.status_code, 401)
        self.assertFalse(Shipment.objects.filter(ndr_id="NDRNOSECRET").exists())

    @override_settings(TMS_WEBHOOK_SECRET="test-webhook-secret")
    def test_webhook_rejects_invalid_and_malformed_signatures(self):
        payload = json.dumps({"ndr_id": "NDRBADSIG", "awb": "DLVBADSIG"}).encode("utf-8")
        for signature in ("0" * 64, "sha256=not-hex", "sha256=" + "a" * 63):
            response = self.api.post(
                "/api/v1/tms/webhooks/ndr/",
                data=payload,
                content_type="application/json",
                HTTP_X_TMS_SIGNATURE=signature,
            )
            self.assertEqual(response.status_code, 401)
        self.assertFalse(Shipment.objects.filter(ndr_id="NDRBADSIG").exists())

    def test_stop_opt_out_blocks_outbound_messages(self):
        _, conv = self._seed_shipment_and_conversation()
        r = self.api.post(
            f"/api/v1/conversations/{conv.id}/messages/",
            {"sender": "customer", "content": "STOP messaging me"},
            format="json",
        )
        self.assertEqual(r.status_code, 201)
        conv.refresh_from_db()
        self.assertTrue(conv.opted_out)

        blocked = self.api.post(
            f"/api/v1/conversations/{conv.id}/messages/",
            {"sender": "agent", "content": "Still trying to reach you"},
            format="json",
        )
        self.assertEqual(blocked.status_code, 409)

    def test_single_reminder_cap_escalates_on_second_attempt(self):
        _, conv = self._seed_shipment_and_conversation()
        r1 = self.api.post(f"/api/v1/conversations/{conv.id}/reminder/", {}, format="json")
        self.assertEqual(r1.status_code, 201)
        self.assertTrue(r1.data["sent"])

        r2 = self.api.post(f"/api/v1/conversations/{conv.id}/reminder/", {}, format="json")
        self.assertEqual(r2.status_code, 200)
        self.assertFalse(r2.data["sent"])
        self.assertTrue(r2.data["escalated"])

    def test_agent_redacts_pii_and_simulates_reattempt(self):
        shipment, conv = self._seed_shipment_and_conversation()
        Message.objects.create(
            conversation=conv,
            sender=Message.Sender.CUSTOMER,
            content="Please call 9876543210, kal subah theek hai",
        )
        result = process_conversation_turn(conv, execute_tms=False)
        self.assertTrue(result["processed"])
        self.assertEqual(result["action"], "reattempt")
        self.assertEqual(result["language"], "hinglish")
        shipment.refresh_from_db()
        self.assertEqual(shipment.status, Shipment.Status.OPEN)
        self.assertEqual(shipment.tms_execution_state, Shipment.TMSExecutionState.SIMULATED)
        self.assertIn("Demo only", result["reply_text"])
        self.assertIsNone(result["tool_succeeded"])
        activity = conv.agent_logs.first()
        self.assertNotIn("9876543210", activity.redacted_input)
        self.assertIn("[PHONE_REDACTED]", activity.redacted_input)

    def _run_simulated_action(self, content, action):
        shipment, conv = self._seed_shipment_and_conversation()
        Message.objects.create(conversation=conv, sender=Message.Sender.CUSTOMER, content=content)
        result = process_conversation_turn(conv, execute_tms=False)
        shipment.refresh_from_db()
        activity = conv.agent_logs.first()
        self.assertEqual(result["action"], action)
        self.assertEqual(result["execution_state"], "simulated")
        self.assertEqual(shipment.tms_execution_state, "simulated")
        self.assertEqual(shipment.status, Shipment.Status.OPEN)
        self.assertIn("Demo only", result["reply_text"])
        self.assertEqual(activity.execution_state, "simulated")
        return shipment, result

    def test_simulated_address_correction(self):
        self._run_simulated_action(
            "Please update my address to: Flat 302, Shanti Apartments, near SBI ATM, pincode 560038",
            "address_update",
        )

    def test_simulated_prepaid_conversion(self):
        self._run_simulated_action("Please send a payment link so I can pay online", "prepaid")

    def test_simulated_rto(self):
        self._run_simulated_action("I never ordered this, please cancel", "rto")

    def test_successful_tms_response_confirms_and_updates_shipment(self):
        shipment, conv = self._seed_shipment_and_conversation()
        Message.objects.create(conversation=conv, sender=Message.Sender.CUSTOMER, content="Tomorrow morning works")

        def handler(request):
            self.assertEqual(request.url.path, f"/v1/shipments/{shipment.awb}/reattempt")
            return httpx.Response(200, json={"accepted": True})

        with httpx.Client(transport=httpx.MockTransport(handler)) as http_client:
            client = TMSClient(api_key="test-key", http_client=http_client, sleep_fn=lambda _: None)
            result = process_conversation_turn(conv, execute_tms=True, tms_client=client)
        shipment.refresh_from_db()
        self.assertEqual(result["execution_state"], "confirmed")
        self.assertTrue(result["tool_succeeded"])
        self.assertEqual(shipment.tms_execution_state, "confirmed")
        self.assertEqual(shipment.status, Shipment.Status.RESCHEDULED)

    def test_failed_tms_write_does_not_confirm_shipment(self):
        shipment, conv = self._seed_shipment_and_conversation()
        Message.objects.create(conversation=conv, sender=Message.Sender.CUSTOMER, content="Tomorrow morning works")
        def handler(_request):
            return httpx.Response(500, json={"error": "sandbox unavailable"})

        with httpx.Client(transport=httpx.MockTransport(handler)) as http_client:
            client = TMSClient(api_key="test-key", http_client=http_client, max_retries=0, sleep_fn=lambda _: None)
            result = process_conversation_turn(conv, execute_tms=True, tms_client=client)
        shipment.refresh_from_db()
        self.assertEqual(result["execution_state"], "failed")
        self.assertFalse(result["tool_succeeded"])
        self.assertEqual(shipment.tms_execution_state, "failed")
        self.assertEqual(shipment.status, Shipment.Status.OPEN)

    def test_stop_is_locally_suppressed_when_tms_unavailable(self):
        shipment, conv = self._seed_shipment_and_conversation()
        Message.objects.create(conversation=conv, sender=Message.Sender.CUSTOMER, content="STOP")
        result = process_conversation_turn(
            conv,
            execute_tms=True,
            tms_client=TMSClient(api_key="", sleep_fn=lambda _: None),
        )
        shipment.refresh_from_db()
        conv.refresh_from_db()
        self.assertTrue(shipment.opted_out)
        self.assertTrue(conv.opted_out)
        self.assertEqual(shipment.tms_execution_state, "failed")
        self.assertEqual(result["execution_state"], "failed")
        self.assertFalse(result["tool_succeeded"])

    def test_analytics_summary(self):
        shipment, _ = self._seed_shipment_and_conversation()
        shipment.status = Shipment.Status.RESCHEDULED
        shipment.save(update_fields=["status"])
        r = self.api.get("/api/v1/analytics/summary/")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["total_ndrs"], 1)
        self.assertEqual(r.data["rescued_shipments"], 1)
        self.assertEqual(r.data["estimated_savings_min_inr"], 150)
        self.assertEqual(r.data["estimated_savings_max_inr"], 200)

    def test_parse_address_from_text(self):
        line1, landmark, pincode = parse_address_from_text(
            "Please update my address to: Flat 302, Shanti Apartments, near SBI ATM, pincode 560038."
        )
        self.assertEqual(line1, "Flat 302, Shanti Apartments")
        self.assertEqual(landmark, "SBI ATM")
        self.assertEqual(pincode, "560038")

    @override_settings(TMS_WEBHOOK_SECRET="top-secret")
    def test_webhook_hmac_signature_enforcement(self):
        payload = {
            "ndr_id": "NDRHMAC01",
            "awb": "DLVHMAC01",
            "brand": "Wakefit",
            "reason_code": "ADDRESS_ISSUE",
            "customer": {"name": "Ravi", "phone": "9000000009"},
            "address": {"line1": "1, Main Rd", "city": "Mumbai", "pincode": "400001"},
        }
        raw = json.dumps(payload).encode("utf-8")
        # Rejected when missing signature
        bad = self.api.post("/api/v1/tms/webhooks/ndr/", data=raw, content_type="application/json")
        self.assertEqual(bad.status_code, 401)
        # Accepted with valid HMAC-SHA256
        sig = hmac.new(b"top-secret", raw, hashlib.sha256).hexdigest()
        good = self.api.post(
            "/api/v1/tms/webhooks/ndr/",
            data=raw,
            content_type="application/json",
            HTTP_X_TMS_SIGNATURE=f"sha256={sig}",
        )
        self.assertEqual(good.status_code, 200)
        self.assertTrue(good.data["created"])

    @override_settings(AI_API_KEY="mock-ai-key", AI_BASE_URL="https://mock.llm/v1", AI_MODEL="gpt-4o-mini")
    def test_llm_adapter_parses_structured_output_and_cost(self):
        def handler(_request: httpx.Request) -> httpx.Response:
            return httpx.Response(
                200,
                json={
                    "choices": [
                        {
                            "message": {
                                "content": json.dumps(
                                    {
                                        "action": "reattempt",
                                        "language": "hinglish",
                                        "confidence": 0.95,
                                        "reply_text": "Kal subah delivery schedule kar denge.",
                                        "slot": "morning",
                                        "day_offset": 1,
                                        "pincode": None,
                                        "reason": "Customer requested tomorrow morning",
                                    }
                                )
                            }
                        }
                    ],
                    "usage": {"prompt_tokens": 200, "completion_tokens": 50},
                },
            )

        with httpx.Client(transport=httpx.MockTransport(handler)) as mock_client:
            res = call_llm_classifier(
                "Kal subah bhej do [PHONE_REDACTED]",
                reason_code="CUSTOMER_NOT_REACHABLE",
                fallback_lang="hinglish",
                http_client=mock_client,
            )
        self.assertIsNotNone(res)
        self.assertEqual(res.decision.action, "reattempt")
        self.assertEqual(res.decision.slot, "morning")
        self.assertEqual(res.cost_inr, estimate_cost_inr(200, 50))
        self.assertLess(float(res.cost_inr), 10.0)

