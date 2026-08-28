import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.services.kill_switch import kill_switch_manager, KillSwitchManager
from app.services.decider import DeciderService
from app.models.transaction import Transaction
from app.models.diagnosis import Diagnosis


@pytest.fixture(autouse=True)
def reset_kill_switch():
    """Ensure clean kill switch state before and after each test."""
    kill_switch_manager.deactivate()
    kill_switch_manager.reset_stats()
    yield
    kill_switch_manager.deactivate()
    kill_switch_manager.reset_stats()


def test_kill_switch_manager_lifecycle():
    manager = KillSwitchManager()
    assert manager.is_active is False
    assert manager.get_status()["is_active"] is False

    status = manager.activate(reason="High anomaly spike in Mumbai region", operator="DevOps Lead")
    assert manager.is_active is True
    assert status["is_active"] is True
    assert status["activated_by"] == "DevOps Lead"
    assert status["reason"] == "High anomaly spike in Mumbai region"

    manager.record_diversion()
    manager.record_diversion()
    assert manager.get_status()["diverted_count"] == 2

    status_deact = manager.deactivate(operator="DevOps Lead")
    assert manager.is_active is False
    assert status_deact["is_active"] is False


@pytest.mark.asyncio
async def test_decider_diverts_all_traffic_when_kill_switch_active():
    decider = DeciderService()
    txn = Transaction(
        transaction_id="txn_test_ks_01",
        customer_id="cust_ks_01",
        customer_phone="+919876543210",
        amount=2500.0,
        channel="checkout",
        raw_gateway_message="OTP_EXPIRED",
        timestamp="2026-08-28T10:00:00Z",
        prior_response_pattern="responsive",
        status="failed",
        retry_count=0,
        customer_language_pref="en",
    )
    diagnosis = Diagnosis(
        transaction_id="txn_test_ks_01",
        root_cause="SOFT_DECLINE_3DS_TIMEOUT",
        confidence_score=0.95,
        is_recoverable=True,
        llm_reasoning="Recoverable 3DS timeout",
        key_factors=["otp_timeout"],
    )
    guardrail_result = {"passed": True, "reason": None, "checks": {}}

    # When inactive -> normal decision
    decision_normal = await decider.decide(txn, diagnosis, guardrail_result)
    assert decision_normal.action != "ESCALATE_TO_EXCEPTION"

    # Activate Kill Switch
    kill_switch_manager.activate(reason="Judge emergency override demo", operator="Judge")
    
    # When active -> immediate forced escalation to human queue
    decision_killed = await decider.decide(txn, diagnosis, guardrail_result)
    assert decision_killed.action == "ESCALATE_TO_EXCEPTION"
    assert decision_killed.scheduled_delay_seconds == 0
    assert "EMERGENCY KILL SWITCH" in decision_killed.reasoning
    assert kill_switch_manager.get_status()["diverted_count"] == 1


def test_api_kill_switch_endpoints():
    client = TestClient(app)

    # 1. Check initial status
    resp = client.get("/api/kill-switch/status")
    assert resp.status_code == 200
    data = resp.json()
    assert data["is_active"] is False

    # 2. Toggle Kill Switch ON
    resp_on = client.post(
        "/api/kill-switch/toggle",
        json={"active": True, "reason": "Testing emergency override", "operator": "Chief Risk Officer"}
    )
    assert resp_on.status_code == 200
    data_on = resp_on.json()
    assert data_on["is_active"] is True
    assert data_on["activated_by"] == "Chief Risk Officer"

    # 3. Verify status endpoint reflects active
    resp_check = client.get("/api/kill-switch/status")
    assert resp_check.json()["is_active"] is True

    # 4. Toggle Kill Switch OFF
    resp_off = client.post(
        "/api/kill-switch/toggle",
        json={"active": False, "operator": "Chief Risk Officer"}
    )
    assert resp_off.status_code == 200
    assert resp_off.json()["is_active"] is False
