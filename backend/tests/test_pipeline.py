import re
from datetime import datetime, timezone
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.models.transaction import Transaction
from app.models.diagnosis import Diagnosis
from app.models.decision import Decision
from app.integrations.claude_client import ClaudeClient
from app.integrations.razorpay_client import RazorpayClient
from app.services.detector import DetectorService
from app.services.diagnoser import DiagnoserService
from app.services.guardrail import GuardrailEngine
from app.services.decider import DeciderService
from app.services.message_generator import MessageGenerator
from app.services.action_executor import ActionExecutor


@pytest.fixture
def client():
    return TestClient(app)


@pytest.fixture
def rzp_sim_client():
    return RazorpayClient(simulation_mode=True)


@pytest.fixture
def action_executor(rzp_sim_client):
    return ActionExecutor(razorpay_client=rzp_sim_client)


def test_razorpay_payment_link_creation(rzp_sim_client):
    link = rzp_sim_client.create_payment_link(
        amount=1499.0,
        customer_id="cust_test_101",
        description="Test payment recovery link",
        customer_phone="+919876543210",
    )

    assert link["id"].startswith("plink_")
    assert link["short_url"].startswith("https://rzp.io/i/")
    assert link["status"] == "created"
    assert link["amount"] == 1499.0


@pytest.mark.asyncio
async def test_action_executor_scheduled_nudge(action_executor):
    txn = Transaction(
        transaction_id="txn_exec_001",
        amount=2199.0,
        currency="INR",
        raw_gateway_message="NPCI_RESP_U30: Low balance",
        customer_id="cust_exec_001",
        customer_phone="+919876543210",
        customer_language_pref="hinglish",
        timestamp=datetime.now(timezone.utc),
        channel="checkout",
        prior_response_pattern="responsive",
        retry_count=0,
        status="failed",
    )

    decision = Decision(
        transaction_id="txn_exec_001",
        action="SCHEDULED_RETRY_WITH_NUDGE",
        scheduled_delay_seconds=21600,
        nudge_channel="whatsapp_sim",
        nudge_language="hinglish",
        nudge_tone="gentle",
        reasoning="Insufficient funds recovery",
        confidence=0.9,
    )

    nudge_template = "Namaste! Aapka ₹2,199 incomplete hai. Pay karein: {payment_link}"
    result = await action_executor.execute(txn, decision, nudge_template=nudge_template)

    assert result["executed"] is True
    assert result["action"] == "SCHEDULED_RETRY_WITH_NUDGE"
    assert result["razorpay_action_ref"].startswith("plink_")
    assert result["payment_link_url"].startswith("https://rzp.io/i/")
    assert "{payment_link}" not in result["nudge_message_sent"]
    assert "https://rzp.io/i/" in result["nudge_message_sent"]


@pytest.mark.asyncio
async def test_action_executor_escalates_without_link(action_executor):
    txn = Transaction(
        transaction_id="txn_exec_002",
        amount=12000.0,
        currency="INR",
        raw_gateway_message="CARD_STOLEN",
        customer_id="cust_exec_002",
        customer_phone="+919876543211",
        customer_language_pref="en",
        timestamp=datetime.now(timezone.utc),
        channel="checkout",
        prior_response_pattern="silent",
        retry_count=0,
        status="failed",
    )

    decision = Decision(
        transaction_id="txn_exec_002",
        action="ESCALATE_TO_EXCEPTION",
        scheduled_delay_seconds=0,
        nudge_channel="none",
        nudge_language=None,
        nudge_tone=None,
        reasoning="Hard decline never retried",
        confidence=1.0,
    )

    result = await action_executor.execute(txn, decision)
    assert result["executed"] is False
    assert result["status"] == "ESCALATED"
    assert result["razorpay_action_ref"] is None
    assert result["payment_link_url"] is None


def test_razorpay_webhook_endpoint(client):
    webhook_payload = {
        "event": "payment_link.paid",
        "payload": {
            "payment_link": {
                "entity": {
                    "id": "plink_test_webhook_123",
                    "amount": 250000,
                    "status": "paid",
                    "short_url": "https://rzp.io/i/testlink",
                }
            }
        }
    }

    response = client.post(
        "/webhook/razorpay",
        json=webhook_payload,
        headers={"X-Razorpay-Signature": "test_sig"}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "success"
    assert data["event"] == "payment_link.paid"
    assert data["payment_id"].startswith("pay_")


def test_simulate_customer_payment_webhook_loop(client):
    """Verifies that simulating customer payment triggers webhook processing and marks txn recovered."""
    response = client.post(
        "/webhook/simulate-payment",
        json={
            "transaction_id": "txn_001",
            "payment_link_id": "plink_test_sim_001",
            "payment_method": "upi"
        }
    )
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "success"
    assert data["transaction_id"] == "txn_001"
    assert data["audit_log"]["outcome"] == "RECOVERED"
    assert data["audit_log"]["razorpay_payment_id"].startswith("pay_")
    assert data["audit_log"]["webhook_verified_at"] is not None
    assert data["live_metrics"]["recovered_count"] >= 1


@pytest.mark.asyncio
async def test_full_pipeline_end_to_end_single_transaction():
    """Validates entire Phase 1-4 pipeline execution on a single transaction."""
    claude = ClaudeClient(api_key="sk-ant-mock-test")
    rzp = RazorpayClient(simulation_mode=True)

    detector = DetectorService()
    diagnoser = DiagnoserService(claude_client=claude)
    guardrail = GuardrailEngine()
    decider = DeciderService(claude_client=claude)
    msg_gen = MessageGenerator(claude_client=claude)
    executor = ActionExecutor(razorpay_client=rzp)

    txn = Transaction(
        transaction_id="txn_e2e_001",
        amount=1499.0,
        currency="INR",
        raw_gateway_message="BANK_ERR_51: Available balance low. Issuer bank declined debit attempt.",
        customer_id="cust_e2e_001",
        customer_phone="+919876543299",
        customer_language_pref="hinglish",
        timestamp=datetime.now(timezone.utc),
        channel="checkout",
        prior_response_pattern="responsive",
        retry_count=0,
        status="failed",
    )

    # Step 1: Detect
    risk = detector.detect(txn)
    assert risk["is_at_risk"] is True

    # Step 2: Diagnose
    diag = await diagnoser.diagnose(txn)
    assert diag.root_cause == "SOFT_DECLINE_INSUFFICIENT_FUNDS"
    assert diag.is_recoverable is True

    # Step 3: Guardrail
    g_res = guardrail.check(txn, diag)
    assert g_res["passed"] is True

    # Step 4: Decide
    dec = await decider.decide(txn, diag, g_res)
    assert dec.action == "SCHEDULED_RETRY_WITH_NUDGE"

    # Step 5: Message
    raw_msg = await msg_gen.generate(txn, dec)
    assert raw_msg is not None
    assert "{payment_link}" in raw_msg

    # Step 6: Action Execution
    exec_res = await executor.execute(txn, dec, nudge_template=raw_msg)
    assert exec_res["executed"] is True
    assert exec_res["razorpay_action_ref"].startswith("plink_")
    assert exec_res["payment_link_url"].startswith("https://rzp.io/i/")
    assert "https://rzp.io/i/" in exec_res["nudge_message_sent"]
    assert exec_res["whatsapp_deep_link"].startswith("https://wa.me/919876543299?text=")
    assert "Namaste" in exec_res["voice_script"]


def test_communication_client_whatsapp_and_voice():
    from app.integrations.communication_client import CommunicationClient

    comm = CommunicationClient()
    phone = "+91 98765 43210"
    msg = "Aapka ₹1,499 ka payment pending hai: https://rzp.io/i/test"

    wa_link = comm.generate_whatsapp_deep_link(phone, msg)
    assert wa_link.startswith("https://wa.me/919876543210?text=")
    assert "919876543210" in wa_link
    assert "rzp.io" in wa_link

    txn = Transaction(
        transaction_id="txn_comm_01",
        amount=1499.0,
        currency="INR",
        raw_gateway_message="NPCI_RESP_U30: Low balance",
        customer_id="cust_comm_01",
        customer_phone="+919876543210",
        customer_language_pref="hinglish",
        timestamp=datetime.now(timezone.utc),
        channel="checkout",
        prior_response_pattern="responsive",
        retry_count=0,
        status="failed",
    )

    dec = Decision(
        transaction_id="txn_comm_01",
        action="SCHEDULED_RETRY_WITH_NUDGE",
        scheduled_delay_seconds=3600,
        nudge_channel="whatsapp_sim",
        nudge_language="hinglish",
        nudge_tone="gentle",
        reasoning="Test gentle nudge",
        confidence=0.9,
    )

    voice_script = comm.generate_hinglish_voice_script(txn, dec, payment_link_url="https://rzp.io/i/test")
    assert "Namaste" in voice_script
    assert "1,499" in voice_script
    assert "WhatsApp" in voice_script
