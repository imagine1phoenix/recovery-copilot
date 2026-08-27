from typing import Dict, Any
from app.models.transaction import Transaction


class DetectorService:
    """Detects at-risk transactions and evaluates financial exposure and urgency."""

    def detect(self, transaction: Transaction) -> Dict[str, Any]:
        """
        Returns metadata:
        {
            "is_at_risk": bool,
            "risk_amount": float,
            "urgency": "HIGH" | "MEDIUM" | "LOW",
            "category": "HIGH_VALUE" | "STANDARD" | "MICRO"
        }
        """
        is_at_risk = transaction.status in ["failed", "abandoned", "pending"]
        amount = transaction.amount

        # Urgency classification
        if transaction.channel == "subscription":
            urgency = "HIGH" if amount >= 2000 else "MEDIUM"
        elif transaction.retry_count >= 2:
            urgency = "HIGH"
        elif amount >= 5000:
            urgency = "HIGH"
        elif amount >= 1500:
            urgency = "MEDIUM"
        else:
            urgency = "LOW"

        # Category classification
        if amount >= 5000:
            category = "HIGH_VALUE"
        elif amount <= 500:
            category = "MICRO"
        else:
            category = "STANDARD"

        return {
            "is_at_risk": is_at_risk,
            "risk_amount": amount if is_at_risk else 0.0,
            "urgency": urgency,
            "category": category,
        }
