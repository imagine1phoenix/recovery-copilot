import json
import pytest
from fastapi.testclient import TestClient

from app.main import app
from data.generate_dataset import generate_batch
from app.models.transaction import Transaction
from app.services.baseline_runner import BaselineRunner
from app.services.audit_logger import audit_logger


@pytest.fixture
def client():
    return TestClient(app)


def test_baseline_runner_metrics():
    batch = generate_batch(count=60, seed=42)
    txns = [Transaction(**t) for t in batch]
    runner = BaselineRunner(seed=42)
    metrics = runner.run(txns)

    assert metrics["total_transactions"] == 60
    assert metrics["processed_count"] == 60
    assert 0.15 <= metrics["recovery_rate"] <= 0.35, f"Expected baseline rate ~20-30%, got {metrics['recovery_rate']}"
    assert metrics["amount_recovered"] > 0
    assert metrics["wasted_hard_decline_retries"] > 0, "Expected wasted retries on hard declines"
    assert len(metrics["breakdown"]) == 60


def test_api_batch_run_baseline_endpoint(client):
    response = client.post("/api/batch/run-baseline")
    assert response.status_code == 200
    data = response.json()
    assert data["total_transactions"] == 60
    assert "recovery_rate" in data
    assert "amount_recovered" in data


def test_api_metrics_and_uplift(client):
    # Run full batch via test client stream or simulate full audit run
    from app.services.detector import DetectorService
    from app.services.diagnoser import DiagnoserService
    from app.services.guardrail import GuardrailEngine
    from app.services.decider import DeciderService
    from app.services.message_generator import MessageGenerator
    from app.services.action_executor import ActionExecutor
    from app.services.outcome_model import OutcomeModel
    from app.integrations.claude_client import ClaudeClient
    from app.integrations.razorpay_client import RazorpayClient
    from app.models.audit_log import AuditLog
    from datetime import datetime, timezone
    import asyncio

    claude = ClaudeClient(api_key="sk-ant-mock-test")
    rzp = RazorpayClient(simulation_mode=True)
    detector = DetectorService()
    diagnoser = DiagnoserService(claude_client=claude)
    guardrail = GuardrailEngine()
    decider = DeciderService(claude_client=claude)
    msg_gen = MessageGenerator(claude_client=claude)
    executor = ActionExecutor(razorpay_client=rzp)
    outcome_model = OutcomeModel(seed=42)

    batch = generate_batch(count=60, seed=42)
    txns = [Transaction(**t) for t in batch]
    audit_logger.clear()

    async def run_all():
        for txn in txns:
            diag = await diagnoser.diagnose(txn)
            g_check = guardrail.check(txn, diag)
            decision = await decider.decide(txn, diag, g_check)
            nudge = await msg_gen.generate(txn, decision)
            exec_res = await executor.execute(txn, decision, nudge_template=nudge)
            outcome = outcome_model.evaluate_outcome(diag, decision)

            log_entry = AuditLog(
                transaction_id=txn.transaction_id,
                timestamp=datetime.now(timezone.utc),
                raw_gateway_message=txn.raw_gateway_message,
                diagnosis=diag,
                guardrail_checks=g_check,
                decision=decision,
                razorpay_action_ref=exec_res.get("razorpay_action_ref"),
                payment_link_url=exec_res.get("payment_link_url"),
                nudge_message_sent=exec_res.get("nudge_message_sent"),
                outcome=outcome, # type: ignore
            )
            audit_logger.log(log_entry)

    asyncio.run(run_all())

    # Verify audit entries
    logs = audit_logger.get_all()
    assert len(logs) == 60

    # Test /api/metrics
    res = client.get("/api/metrics")
    assert res.status_code == 200
    metrics_data = res.json()

    agent = metrics_data["agent"]
    baseline = metrics_data["baseline"]
    uplift = metrics_data["uplift_percentage_points"]

    assert agent["processed_count"] == 60
    assert agent["recovery_rate"] > baseline["recovery_rate"]
    assert uplift >= 10.0, f"Expected uplift >= 10 percentage points, got {uplift} pp"
    assert metrics_data["additional_revenue_recovered"] > 0

    # Test /api/exceptions
    exc_res = client.get("/api/exceptions")
    assert exc_res.status_code == 200
    exceptions = exc_res.json()
    assert len(exceptions) >= 12, f"Expected at least 12 escalated hard declines/retries, got {len(exceptions)}"
    for exc in exceptions:
        assert exc["outcome"] == "ESCALATED"
        assert exc["guardrail_checks"]["passed"] is False

    # Test /api/audit/{transaction_id}
    single_audit_res = client.get("/api/audit/txn_001")
    assert single_audit_res.status_code == 200
    single_audit = single_audit_res.json()
    assert single_audit["transaction_id"] == "txn_001"
    assert "diagnosis" in single_audit
    assert "decision" in single_audit


def test_outcome_model_empirical_benchmarks():
    from app.services.outcome_model import OutcomeModel
    from app.models.diagnosis import Diagnosis
    from app.models.decision import Decision

    model = OutcomeModel(seed=42)

    # 1. Hard declines must NEVER recover (0% probability, always ESCALATED)
    hard_diag = Diagnosis(
        transaction_id="txn_test_01",
        root_cause="HARD_DECLINE_FRAUD",
        confidence_score=0.98,
        is_recoverable=False,
        llm_reasoning="Fraud flag detected by issuer."
    )
    hard_decision = Decision(
        transaction_id="txn_test_01",
        action="ESCALATE_TO_EXCEPTION",
        scheduled_delay_seconds=0,
        nudge_channel=None,
        nudge_tone=None,
        nudge_language="en",
        reasoning="Hard decline escalation.",
        confidence=0.99
    )
    assert model.evaluate_outcome(hard_diag, hard_decision) == "ESCALATED"

    # 2. Check empirical probabilities are configured and non-zero for soft recovery
    assert model.RECOVERY_PROBABILITIES[("SOFT_DECLINE_INSUFFICIENT_FUNDS", "SCHEDULED_RETRY_WITH_NUDGE")] == 0.62
    assert model.RECOVERY_PROBABILITIES[("SOFT_DECLINE_3DS_TIMEOUT", "SCHEDULED_RETRY_WITH_NUDGE")] == 0.58
    assert model.RECOVERY_PROBABILITIES[("CHECKOUT_ABANDONMENT", "NUDGE_ONLY")] == 0.28
    assert model.RECOVERY_PROBABILITIES[("SUBSCRIPTION_MANDATE_FAILURE", "SCHEDULED_RETRY_WITH_NUDGE")] == 0.55

