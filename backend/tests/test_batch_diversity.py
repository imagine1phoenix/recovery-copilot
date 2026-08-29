import pytest
from fastapi.testclient import TestClient
from app.main import app
from data.generate_dataset import generate_anonymized_prod_sample, generate_chaos_edge_cases, save_dataset
from app.services.diagnoser import DiagnoserService
from app.models.transaction import Transaction


@pytest.fixture(autouse=True)
def restore_synthetic_dataset():
    """Ensure transactions.json is restored to standard synthetic batch before and after tests."""
    save_dataset()
    yield
    save_dataset()


def test_anonymized_prod_sample_distribution():
    sample = generate_anonymized_prod_sample(count=60)
    assert len(sample) == 60

    abandonment = sum(1 for t in sample if t["status"] == "abandoned")
    subscription = sum(1 for t in sample if t["channel"] == "subscription")
    hard = sum(1 for t in sample if t["channel"] == "checkout" and ("FRAUD" in t["raw_gateway_message"] or "STOLEN" in t["raw_gateway_message"] or "RISK" in t["raw_gateway_message"] or "INVALID" in t["raw_gateway_message"] or "EXPIRED_CARD" in t["raw_gateway_message"] or "CARD_NOT_FOUND" in t["raw_gateway_message"] or "INACTIVE" in t["raw_gateway_message"] or "CVV" in t["raw_gateway_message"]))
    soft = sum(1 for t in sample if t["status"] == "failed" and t["channel"] == "checkout" and not ("FRAUD" in t["raw_gateway_message"] or "STOLEN" in t["raw_gateway_message"] or "RISK" in t["raw_gateway_message"] or "INVALID" in t["raw_gateway_message"] or "EXPIRED_CARD" in t["raw_gateway_message"] or "CARD_NOT_FOUND" in t["raw_gateway_message"] or "INACTIVE" in t["raw_gateway_message"] or "CVV" in t["raw_gateway_message"]))

    assert soft == 24  # 40%
    assert abandonment == 15  # 25%
    assert subscription == 12  # 20%
    assert hard == 9  # 15%
    assert soft + abandonment + subscription + hard == 60



def test_chaos_edge_cases_structure():
    chaos = generate_chaos_edge_cases()
    assert len(chaos) == 10
    ids = [c["transaction_id"] for c in chaos]
    assert "txn_chaos_001" in ids
    assert "txn_chaos_010" in ids


def test_api_batch_diversity_endpoints():
    client = TestClient(app)

    # 1. Load Anonymized Sample
    resp_sample = client.post("/api/batch/load-sample")
    assert resp_sample.status_code == 200
    data_sample = resp_sample.json()
    assert data_sample["status"] == "loaded_anonymized_sample"
    assert data_sample["count"] == 60
    assert "composition" in data_sample

    # 2. Inject Chaos
    resp_chaos = client.post("/api/batch/inject-chaos")
    assert resp_chaos.status_code == 200
    data_chaos = resp_chaos.json()
    assert data_chaos["status"] == "chaos_injected"
    assert data_chaos["injected_count"] == 10
    assert data_chaos["total_count"] >= 10
    assert any(t["transaction_id"] == "txn_chaos_001" for t in data_chaos["transactions"])


@pytest.mark.asyncio
async def test_diagnoser_handles_chaos_edge_cases_gracefully():
    diagnoser = DiagnoserService()
    chaos = generate_chaos_edge_cases()

    # Run diagnoser on all 10 exotic chaos cases
    for c in chaos:
        txn = Transaction(**c)
        diagnosis = await diagnoser.diagnose(txn)
        assert diagnosis is not None
        assert diagnosis.transaction_id == txn.transaction_id
        assert diagnosis.confidence_score >= 0.0
        assert len(diagnosis.llm_reasoning) > 0
