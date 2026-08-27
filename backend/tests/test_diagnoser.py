from datetime import datetime, timezone
import pytest
from app.models.transaction import Transaction
from app.services.diagnoser import DiagnoserService
from app.integrations.claude_client import ClaudeClient


@pytest.fixture
def diagnoser():
    # Use mock/offline client to test deterministic diagnosis pipeline
    client = ClaudeClient(api_key="sk-ant-mock-test")
    return DiagnoserService(claude_client=client)


@pytest.mark.asyncio
async def test_diagnose_soft_decline_insufficient_funds(diagnoser):
    txn = Transaction(
        transaction_id="txn_test_001",
        amount=2499.0,
        currency="INR",
        raw_gateway_message="NPCI_RESP_U30: Debit failed due to insufficient balance in linked savings A/C.",
        customer_id="cust_001",
        customer_phone="+919876543210",
        customer_language_pref="hinglish",
        timestamp=datetime.now(timezone.utc),
        channel="checkout",
        prior_response_pattern="responsive",
        retry_count=0,
        status="failed",
    )
    diagnosis = await diagnoser.diagnose(txn)

    assert diagnosis.transaction_id == "txn_test_001"
    assert diagnosis.root_cause == "SOFT_DECLINE_INSUFFICIENT_FUNDS"
    assert diagnosis.is_recoverable is True
    assert diagnosis.confidence_score >= 0.7
    assert len(diagnosis.llm_reasoning) > 5


@pytest.mark.asyncio
async def test_diagnose_soft_decline_3ds_timeout(diagnoser):
    txn = Transaction(
        transaction_id="txn_test_002",
        amount=1299.0,
        currency="INR",
        raw_gateway_message="3DS authentication timed out after 180 seconds on ACS page.",
        customer_id="cust_002",
        customer_phone="+919876543211",
        customer_language_pref="en",
        timestamp=datetime.now(timezone.utc),
        channel="checkout",
        prior_response_pattern="slow",
        retry_count=0,
        status="failed",
    )
    diagnosis = await diagnoser.diagnose(txn)

    assert diagnosis.transaction_id == "txn_test_002"
    assert diagnosis.root_cause == "SOFT_DECLINE_3DS_TIMEOUT"
    assert diagnosis.is_recoverable is True
    assert diagnosis.confidence_score >= 0.7


@pytest.mark.asyncio
async def test_diagnose_hard_decline_fraud(diagnoser):
    txn = Transaction(
        transaction_id="txn_test_003",
        amount=19500.0,
        currency="INR",
        raw_gateway_message="FRAUD_RISK_BLOCK: Transaction flagged by issuer fraud scoring engine (Rule F-902).",
        customer_id="cust_003",
        customer_phone="+919876543212",
        customer_language_pref="en",
        timestamp=datetime.now(timezone.utc),
        channel="checkout",
        prior_response_pattern="silent",
        retry_count=0,
        status="failed",
    )
    diagnosis = await diagnoser.diagnose(txn)

    assert diagnosis.transaction_id == "txn_test_003"
    assert diagnosis.root_cause == "HARD_DECLINE_FRAUD"
    assert diagnosis.is_recoverable is False
    assert diagnosis.confidence_score >= 0.7


@pytest.mark.asyncio
async def test_diagnose_hard_decline_invalid_card(diagnoser):
    txn = Transaction(
        transaction_id="txn_test_004",
        amount=4500.0,
        currency="INR",
        raw_gateway_message="INVALID_CARD_NUMBER: Luhn check failed for provided 16-digit card number.",
        customer_id="cust_004",
        customer_phone="+919876543213",
        customer_language_pref="hi",
        timestamp=datetime.now(timezone.utc),
        channel="checkout",
        prior_response_pattern="responsive",
        retry_count=0,
        status="failed",
    )
    diagnosis = await diagnoser.diagnose(txn)

    assert diagnosis.transaction_id == "txn_test_004"
    assert diagnosis.root_cause == "HARD_DECLINE_INVALID_CARD"
    assert diagnosis.is_recoverable is False
    assert diagnosis.confidence_score >= 0.7


@pytest.mark.asyncio
async def test_diagnose_checkout_abandonment(diagnoser):
    txn = Transaction(
        transaction_id="txn_test_005",
        amount=1850.0,
        currency="INR",
        raw_gateway_message="SESSION_IDLE_TIMEOUT: User abandoned checkout at payment selection screen.",
        customer_id="cust_005",
        customer_phone="+919876543214",
        customer_language_pref="hinglish",
        timestamp=datetime.now(timezone.utc),
        channel="checkout",
        prior_response_pattern="slow",
        retry_count=0,
        status="abandoned",
    )
    diagnosis = await diagnoser.diagnose(txn)

    assert diagnosis.transaction_id == "txn_test_005"
    assert diagnosis.root_cause == "CHECKOUT_ABANDONMENT"
    assert diagnosis.is_recoverable is True
    assert diagnosis.confidence_score >= 0.7


@pytest.mark.asyncio
async def test_diagnose_subscription_mandate_failure(diagnoser):
    txn = Transaction(
        transaction_id="txn_test_006",
        amount=999.0,
        currency="INR",
        raw_gateway_message="E_MANDATE_DEBIT_FAILED: Recurring SI debit limit exceeded on card mandate.",
        customer_id="cust_006",
        customer_phone="+919876543215",
        customer_language_pref="hinglish",
        timestamp=datetime.now(timezone.utc),
        channel="subscription",
        prior_response_pattern="responsive",
        retry_count=0,
        status="failed",
    )
    diagnosis = await diagnoser.diagnose(txn)

    assert diagnosis.transaction_id == "txn_test_006"
    assert diagnosis.root_cause == "SUBSCRIPTION_MANDATE_FAILURE"
    assert diagnosis.is_recoverable is True
    assert diagnosis.confidence_score >= 0.7


@pytest.mark.asyncio
async def test_diagnose_unknown_error(diagnoser):
    txn = Transaction(
        transaction_id="txn_test_007",
        amount=500.0,
        currency="INR",
        raw_gateway_message="UNPARSEABLE_CORRUPT_BUFFER_XYZ9999000",
        customer_id="cust_007",
        customer_phone="+919876543216",
        customer_language_pref="en",
        timestamp=datetime.now(timezone.utc),
        channel="checkout",
        prior_response_pattern="silent",
        retry_count=0,
        status="failed",
    )
    diagnosis = await diagnoser.diagnose(txn)

    assert diagnosis.transaction_id == "txn_test_007"
    assert diagnosis.root_cause == "UNKNOWN"
    assert diagnosis.is_recoverable is False
