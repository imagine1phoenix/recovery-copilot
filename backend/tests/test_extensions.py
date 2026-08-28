import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.services.ptp_tracker import PTPTrackerService
from app.services.b2b_chaser import B2BChaserService, B2BInvoice


@pytest.fixture
def client():
    return TestClient(app)


@pytest.mark.asyncio
async def test_ptp_classifier_tomorrow_promise():
    ptp_service = PTPTrackerService()
    result = await ptp_service.classify_reply(
        transaction_id="txn_ptp_01",
        customer_reply="Kal shaam 5 baje pakka pay kar dunga",
        amount=1499.0,
    )

    assert result.intent == "PROMISE_TO_PAY"
    assert result.scheduled_resume_delay_seconds > 0
    assert result.recommended_action == "PAUSE_AND_SCHEDULE_PTP"
    assert result.confidence_score >= 0.8


@pytest.mark.asyncio
async def test_ptp_classifier_salary_window():
    ptp_service = PTPTrackerService()
    result = await ptp_service.classify_reply(
        transaction_id="txn_ptp_02",
        customer_reply="Salary 1st ko aayegi tab link dobara bhejna please",
        amount=4999.0,
    )

    assert result.intent == "PROMISE_TO_PAY"
    assert "Salary" in (result.promised_datetime_description or "")
    assert result.scheduled_resume_delay_seconds >= 86400


@pytest.mark.asyncio
async def test_ptp_classifier_dispute_already_debited():
    ptp_service = PTPTrackerService()
    result = await ptp_service.classify_reply(
        transaction_id="txn_ptp_03",
        customer_reply="Account se paise cut gaye hain, UTR 829104829 check karo",
        amount=2499.0,
    )

    assert result.intent == "DISPUTE_ALREADY_PAID"
    assert result.recommended_action == "TRIGGER_UTR_RECONCILIATION"


def test_b2b_chaser_dunning_calculations():
    b2b_service = B2BChaserService()
    inv = B2BInvoice(
        invoice_id="INV-TEST-001",
        company_name="Acme Infotech Pvt Ltd",
        gstin="29ABCDE1234F1Z5",
        contact_person="Amit Sharma",
        contact_phone="+919876543210",
        contact_email="finance@acme.in",
        amount=118000.0,
        base_amount=100000.0,
        gst_amount=18000.0,
        tds_rate_pct=2.0,
        days_overdue=25,
        payment_terms="Net-30",
        ageing_bucket="16-30 Days",
        status="overdue",
    )

    dunning = b2b_service.generate_dunning_message(inv)
    assert "INV-TEST-001" in dunning["subject"]
    assert "25 days" in dunning["subject"]
    assert "₹2,000.00" in dunning["tds_amount"]  # 2% of 100,000
    assert "₹116,000.00" in dunning["net_payable"]  # 118,000 - 2,000
    assert "https://rzp.io/i/" in dunning["short_link"]


def test_api_ptp_endpoint(client):
    res = client.post(
        "/api/ptp/classify",
        json={
            "transaction_id": "txn_001",
            "customer_reply": "Tomorrow afternoon 2pm I will pay through UPI",
            "amount": 1299.0,
        }
    )
    assert res.status_code == 200
    data = res.json()
    assert data["intent"] == "PROMISE_TO_PAY"
    assert data["recommended_action"] == "PAUSE_AND_SCHEDULE_PTP"


def test_api_b2b_invoices_endpoint(client):
    res = client.get("/api/b2b/invoices")
    assert res.status_code == 200
    invoices = res.json()
    assert len(invoices) >= 5
    assert invoices[0]["invoice_id"].startswith("INV-")
    assert invoices[0]["gstin"] is not None
