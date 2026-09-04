import pytest
from datetime import datetime, timezone
from app.models.diagnosis import Diagnosis
from app.models.decision import Decision
from app.models.audit_log import AuditLog
from app.models.transaction import Transaction
from app.services.outcome_model import OutcomeModel
from app.services.audit_logger import AuditLogger


def test_diagnosis_model_with_key_factors():
    """Verify Diagnosis model correctly supports and serializes key_factors."""
    # Test default
    diag1 = Diagnosis(
        transaction_id="txn_test_01",
        root_cause="SOFT_DECLINE_INSUFFICIENT_FUNDS",
        is_recoverable=True,
        confidence_score=0.92,
        llm_reasoning="Temporary balance deficit",
    )
    assert diag1.key_factors == []
    data1 = diag1.model_dump()
    assert "key_factors" in data1
    assert data1["key_factors"] == []

    # Test with custom key factors
    diag2 = Diagnosis(
        transaction_id="txn_test_02",
        root_cause="HARD_DECLINE_FRAUD",
        is_recoverable=False,
        confidence_score=0.98,
        llm_reasoning="Flagged by issuer risk desk",
        key_factors=["issuer_fraud_rule", "stolen_card_signature"],
    )
    assert diag2.key_factors == ["issuer_fraud_rule", "stolen_card_signature"]
    assert diag2.root_cause == "HARD_DECLINE_FRAUD"


def test_audit_log_model_with_amount():
    """Verify AuditLog correctly preserves and serializes transaction amount."""
    diag = Diagnosis(
        transaction_id="txn_test_03",
        root_cause="CHECKOUT_ABANDONMENT",
        is_recoverable=True,
        confidence_score=0.88,
        llm_reasoning="Cart drop-off at payment screen",
        key_factors=["session_timeout"],
    )
    decision = Decision(
        transaction_id="txn_test_03",
        action="NUDGE_ONLY",
        scheduled_delay_seconds=3600,
        nudge_channel="whatsapp_sim",
        nudge_tone="gentle",
        reasoning="Cart recovery nudge with 1-click payment link",
        confidence=0.88,
    )
    audit = AuditLog(
        transaction_id="txn_test_03",
        amount=2499.0,
        timestamp=datetime.now(timezone.utc),
        raw_gateway_message="SESSION_IDLE_TIMEOUT",
        diagnosis=diag,
        guardrail_checks={"passed": True, "reason": "Passed", "checks": {}},
        decision=decision,
        outcome="RECOVERED",
    )
    assert audit.amount == 2499.0
    dumped = audit.model_dump(mode="json")
    assert dumped["amount"] == 2499.0
    assert dumped["diagnosis"]["key_factors"] == ["session_timeout"]


def test_outcome_model_hard_decline_fraud_guarantee():
    """Verify OutcomeModel guarantees 0.0 recovery and ESCALATED outcome for HARD_DECLINE_FRAUD."""
    model = OutcomeModel(seed=42)
    diag = Diagnosis(
        transaction_id="txn_fraud_01",
        root_cause="HARD_DECLINE_FRAUD",
        is_recoverable=False,
        confidence_score=0.99,
        llm_reasoning="Issuer blocked stolen instrument",
    )
    decision = Decision(
        transaction_id="txn_fraud_01",
        action="ESCALATE_TO_EXCEPTION",
        scheduled_delay_seconds=0,
        reasoning="Guardrail block",
        confidence=1.0,
    )
    outcome = model.evaluate_outcome(diag, decision)
    assert outcome == "ESCALATED"
    assert model.RECOVERY_PROBABILITIES[("HARD_DECLINE_FRAUD", "ESCALATE_TO_EXCEPTION")] == 0.0


def test_audit_logger_computation_with_amounts():
    """Verify AuditLogger correctly aggregates amount_recovered and metrics."""
    logger_instance = AuditLogger()
    logger_instance.clear()

    txns = [
        Transaction(
            transaction_id="txn_a1",
            amount=1500.0,
            currency="INR",
            raw_gateway_message="decline_code 51",
            customer_id="c1",
            customer_phone="+919876543210",
            customer_language_pref="hinglish",
            timestamp=datetime.now(timezone.utc),
            channel="checkout",
            prior_response_pattern="responsive",
            retry_count=0,
            status="failed",
        ),
        Transaction(
            transaction_id="txn_a2",
            amount=3500.0,
            currency="INR",
            raw_gateway_message="CARD_STOLEN",
            customer_id="c2",
            customer_phone="+919876543211",
            customer_language_pref="en",
            timestamp=datetime.now(timezone.utc),
            channel="checkout",
            prior_response_pattern="slow",
            retry_count=0,
            status="failed",
        ),
    ]

    # Log txn_a1 as RECOVERED
    logger_instance.log(
        AuditLog(
            transaction_id="txn_a1",
            amount=1500.0,
            timestamp=datetime.now(timezone.utc),
            raw_gateway_message="decline_code 51",
            diagnosis=Diagnosis(
                transaction_id="txn_a1",
                root_cause="SOFT_DECLINE_INSUFFICIENT_FUNDS",
                is_recoverable=True,
                confidence_score=0.95,
                llm_reasoning="Insufficient balance",
            ),
            guardrail_checks={"passed": True, "reason": "Ok", "checks": {}},
            decision=Decision(
                transaction_id="txn_a1",
                action="SCHEDULED_RETRY_WITH_NUDGE",
                scheduled_delay_seconds=21600,
                reasoning="Delay 6h",
                confidence=0.9,
            ),
            outcome="RECOVERED",
        )
    )

    # Log txn_a2 as ESCALATED
    logger_instance.log(
        AuditLog(
            transaction_id="txn_a2",
            amount=3500.0,
            timestamp=datetime.now(timezone.utc),
            raw_gateway_message="CARD_STOLEN",
            diagnosis=Diagnosis(
                transaction_id="txn_a2",
                root_cause="HARD_DECLINE_FRAUD",
                is_recoverable=False,
                confidence_score=0.99,
                llm_reasoning="Stolen card",
            ),
            guardrail_checks={"passed": False, "reason": "Hard decline never retried", "checks": {}},
            decision=Decision(
                transaction_id="txn_a2",
                action="ESCALATE_TO_EXCEPTION",
                scheduled_delay_seconds=0,
                reasoning="Guardrail block",
                confidence=1.0,
            ),
            outcome="ESCALATED",
        )
    )

    metrics = logger_instance.compute_agent_metrics(total_at_risk_amount=5000.0, transactions=txns)
    assert metrics["total_transactions"] == 2
    assert metrics["recovered_count"] == 1
    assert metrics["escalated_count"] == 1
    assert metrics["amount_recovered"] == 1500.0
    assert metrics["recovery_rate"] == 0.5
