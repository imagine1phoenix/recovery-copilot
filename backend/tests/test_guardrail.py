from datetime import datetime, timezone
import pytest
from app.models.transaction import Transaction
from app.models.diagnosis import Diagnosis
from app.models.decision import Decision
from app.services.guardrail import GuardrailEngine
from app.services.decider import DeciderService
from app.services.message_generator import MessageGenerator
from app.services.diagnoser import DiagnoserService
from app.integrations.claude_client import ClaudeClient


@pytest.fixture
def guardrail():
    return GuardrailEngine()


@pytest.fixture
def decider():
    return DeciderService(claude_client=ClaudeClient(api_key="sk-ant-mock-test"))


@pytest.fixture
def msg_gen():
    return MessageGenerator(claude_client=ClaudeClient(api_key="sk-ant-mock-test"))


@pytest.fixture
def diagnoser():
    return DiagnoserService(claude_client=ClaudeClient(api_key="sk-ant-mock-test"))


def test_guardrail_hard_decline_fraud(guardrail):
    txn = Transaction(
        transaction_id="txn_fraud",
        amount=15000.0,
        currency="INR",
        raw_gateway_message="FRAUD_RISK_BLOCK: Flagged by issuer",
        customer_id="cust_001",
        customer_phone="+919876543210",
        customer_language_pref="en",
        timestamp=datetime.now(timezone.utc),
        channel="checkout",
        prior_response_pattern="silent",
        retry_count=0,
        status="failed",
    )
    diagnosis = Diagnosis(
        transaction_id="txn_fraud",
        root_cause="HARD_DECLINE_FRAUD",
        is_recoverable=False,
        confidence_score=0.95,
        llm_reasoning="Fraud rule triggered",
    )

    result = guardrail.check(txn, diagnosis)
    assert result["passed"] is False
    assert result["reason"] == "Hard decline never retried"
    assert result["checks"]["not_hard_decline"] is False


def test_guardrail_hard_decline_invalid_card(guardrail):
    txn = Transaction(
        transaction_id="txn_invalid_card",
        amount=3500.0,
        currency="INR",
        raw_gateway_message="INVALID_CARD_NUMBER: Luhn check failed",
        customer_id="cust_002",
        customer_phone="+919876543211",
        customer_language_pref="hi",
        timestamp=datetime.now(timezone.utc),
        channel="checkout",
        prior_response_pattern="responsive",
        retry_count=0,
        status="failed",
    )
    diagnosis = Diagnosis(
        transaction_id="txn_invalid_card",
        root_cause="HARD_DECLINE_INVALID_CARD",
        is_recoverable=False,
        confidence_score=0.92,
        llm_reasoning="Card invalid",
    )

    result = guardrail.check(txn, diagnosis)
    assert result["passed"] is False
    assert result["reason"] == "Hard decline never retried"


def test_guardrail_retry_cap_exceeded(guardrail):
    txn = Transaction(
        transaction_id="txn_max_retries",
        amount=1200.0,
        currency="INR",
        raw_gateway_message="decline_code: 51: Insufficient funds",
        customer_id="cust_003",
        customer_phone="+919876543212",
        customer_language_pref="hinglish",
        timestamp=datetime.now(timezone.utc),
        channel="checkout",
        prior_response_pattern="slow",
        retry_count=3,  # Reached MAX_RETRIES
        status="failed",
    )
    diagnosis = Diagnosis(
        transaction_id="txn_max_retries",
        root_cause="SOFT_DECLINE_INSUFFICIENT_FUNDS",
        is_recoverable=True,
        confidence_score=0.90,
        llm_reasoning="Low balance",
    )

    result = guardrail.check(txn, diagnosis)
    assert result["passed"] is False
    assert "Retry cap exceeded" in result["reason"]
    assert result["checks"]["retry_count_ok"] is False


@pytest.mark.asyncio
async def test_decider_escalates_on_guardrail_failure(decider):
    txn = Transaction(
        transaction_id="txn_blocked",
        amount=50000.0,
        currency="INR",
        raw_gateway_message="CARD_STOLEN: Blocked",
        customer_id="cust_004",
        customer_phone="+919876543213",
        customer_language_pref="en",
        timestamp=datetime.now(timezone.utc),
        channel="checkout",
        prior_response_pattern="silent",
        retry_count=0,
        status="failed",
    )
    diagnosis = Diagnosis(
        transaction_id="txn_blocked",
        root_cause="HARD_DECLINE_FRAUD",
        is_recoverable=False,
        confidence_score=0.98,
        llm_reasoning="Stolen card",
    )
    guardrail_res = {"passed": False, "reason": "Hard decline never retried"}

    decision = await decider.decide(txn, diagnosis, guardrail_res)
    assert decision.action == "ESCALATE_TO_EXCEPTION"
    assert "Hard decline never retried" in decision.reasoning
    assert decision.confidence == 1.0


@pytest.mark.asyncio
async def test_message_generator_under_160_chars_all_tones_and_langs(msg_gen):
    txn = Transaction(
        transaction_id="txn_msg",
        amount=1850.0,
        currency="INR",
        raw_gateway_message="decline_code: 51",
        customer_id="cust_005",
        customer_phone="+919876543214",
        customer_language_pref="hinglish",
        timestamp=datetime.now(timezone.utc),
        channel="checkout",
        prior_response_pattern="responsive",
        retry_count=0,
        status="failed",
    )

    tones = ["gentle", "firm", "final"]
    langs = ["hinglish", "hi", "en"]

    for lang in langs:
        for tone in tones:
            decision = Decision(
                transaction_id="txn_msg",
                action="SCHEDULED_RETRY_WITH_NUDGE",
                scheduled_delay_seconds=3600,
                nudge_channel="whatsapp_sim",
                nudge_language=lang,  # type: ignore
                nudge_tone=tone,  # type: ignore
                reasoning="Test tone generation",
                confidence=0.9,
            )
            msg = await msg_gen.generate(txn, decision)
            assert msg is not None
            assert "{payment_link}" in msg, f"Placeholder missing in {lang}-{tone}: {msg}"
            assert len(msg) <= 160, f"Message exceeded 160 chars ({len(msg)} chars) in {lang}-{tone}: {msg}"


@pytest.mark.asyncio
async def test_dry_run_pipeline_on_10_transactions(diagnoser, guardrail, decider, msg_gen):
    import json
    import os

    dataset_path = os.path.join(os.path.dirname(__file__), "..", "data", "transactions.json")
    with open(dataset_path, "r") as f:
        records = json.load(f)[:10]

    txns = [Transaction(**r) for r in records]
    assert len(txns) == 10

    results = []
    for txn in txns:
        diag = await diagnoser.diagnose(txn)
        g_check = guardrail.check(txn, diag)
        dec = await decider.decide(txn, diag, g_check)
        msg = await msg_gen.generate(txn, dec)

        # Invariant 1: Hard declines must always escalate
        if diag.root_cause.startswith("HARD_DECLINE_"):
            assert dec.action == "ESCALATE_TO_EXCEPTION", f"Hard decline did not escalate: {txn.transaction_id}"
            assert g_check["passed"] is False

        # Invariant 2: Retry count >= 3 must always escalate
        if txn.retry_count >= 3:
            assert dec.action == "ESCALATE_TO_EXCEPTION", f"Exceeded retry count did not escalate: {txn.transaction_id}"
            assert g_check["passed"] is False

        # Invariant 3: Message length if generated
        if msg:
            assert len(msg) <= 160
            assert "{payment_link}" in msg

        results.append({
            "txn_id": txn.transaction_id,
            "root_cause": diag.root_cause,
            "guardrail_passed": g_check["passed"],
            "action": dec.action,
            "has_message": msg is not None,
        })

    assert len(results) == 10
    print(f"\nDry run results on 10 transactions:\n{results}")
