import json
import os
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.models.transaction import Transaction
from data.generate_dataset import (
    SOFT_INSUFFICIENT_FUNDS_MESSAGES,
    SOFT_3DS_TIMEOUT_MESSAGES,
    HARD_FRAUD_MESSAGES,
    HARD_INVALID_CARD_MESSAGES,
    CHECKOUT_ABANDONMENT_MESSAGES,
    SUBSCRIPTION_MANDATE_MESSAGES,
)


def test_health_endpoint():
    client = TestClient(app)
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert data["service"] == "recovery-copilot"


def test_synthetic_dataset_schema_and_distribution():
    dataset_path = os.path.join(os.path.dirname(__file__), "..", "data", "transactions.json")
    assert os.path.exists(dataset_path), f"Dataset file not found at {dataset_path}"

    with open(dataset_path, "r", encoding="utf-8") as f:
        records = json.load(f)

    assert len(records) == 60, f"Expected 60 records, found {len(records)}"

    # Validate each record against Pydantic model
    transactions = [Transaction(**rec) for rec in records]
    assert len(transactions) == 60

    # Categorize exactly based on dataset definitions
    def classify(msg: str, channel: str, status: str) -> str:
        if status == "abandoned":
            return "ABANDONMENT"
        if channel == "subscription":
            return "SUBSCRIPTION"
        
        # Check hard decline patterns
        if any(msg.startswith(p.split(":")[0]) for p in HARD_FRAUD_MESSAGES) or \
           any(msg.startswith(p.split(":")[0]) for p in HARD_INVALID_CARD_MESSAGES) or \
           "CARD_STOLEN" in msg or "FRAUD" in msg or "INVALID_CARD" in msg or "EXPIRED_CARD" in msg or "CVV" in msg:
            return "HARD_DECLINE"

        # Check soft decline patterns
        return "SOFT_DECLINE"

    soft_count = 0
    hard_count = 0
    abandon_count = 0
    sub_count = 0

    for t in records:
        category = classify(t["raw_gateway_message"], t["channel"], t["status"])
        if category == "SOFT_DECLINE":
            soft_count += 1
        elif category == "HARD_DECLINE":
            hard_count += 1
        elif category == "ABANDONMENT":
            abandon_count += 1
        elif category == "SUBSCRIPTION":
            sub_count += 1

    # Soft ~40% (24 records), Hard ~20% (12 records), Abandonment ~25% (15 records), Subscription ~15% (9 records)
    assert soft_count == 24, f"Expected 24 soft declines (40%), got {soft_count}"
    assert hard_count == 12, f"Expected 12 hard declines (20%), got {hard_count}"
    assert abandon_count == 15, f"Expected 15 abandonments (25%), got {abandon_count}"
    assert sub_count == 9, f"Expected 9 subscriptions (15%), got {sub_count}"
