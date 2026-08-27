import random
from typing import List, Dict, Any
from app.models.transaction import Transaction
from app.utils.logger import logger


class BaselineRunner:
    """
    Naive Baseline Control Benchmark:
    For every failed transaction, retry immediately up to 3 times blindly.
    No diagnosis, no timing delay, no customer nudges, and NO guardrails against hard declines.
    """

    def __init__(self, seed: int = 42):
        self.seed = seed
        self.rng = random.Random(seed)

    def run(self, transactions: List[Transaction]) -> Dict[str, Any]:
        """
        Executes the naive control loop across all provided transactions.
        Returns metrics summary and per-transaction breakdown.
        """
        self.rng = random.Random(self.seed)

        total_txns = len(transactions)
        total_at_risk = sum(t.amount for t in transactions)
        recovered_count = 0
        amount_recovered = 0.0
        wasted_hard_retries = 0
        breakdown = []

        for txn in transactions:
            msg_upper = txn.raw_gateway_message.upper()
            is_hard = any(
                k in msg_upper
                for k in [
                    "STOLEN", "FRAUD", "RISK_REJECT", "LUHN", "INVALID_CARD",
                    "EXPIRED_CARD", "EXPIRED", "CVV", "INACTIVE_CARD", "CARD_NOT_FOUND"
                ]
            )

            recovered = False
            attempts = 0

            # Blindly retry up to 3 times
            for attempt in range(1, 4):
                attempts += 1
                if is_hard:
                    # Hard declines always fail on naive retry
                    wasted_hard_retries += 1
                    continue
                else:
                    # Probabilities for naive immediate retry without diagnosis, delay or nudges
                    if txn.status == "abandoned":
                        # Abandoned checkout with no nudge has negligible chance of conversion
                        p_success = 0.03 if attempt == 1 else 0.01
                    elif txn.channel == "subscription":
                        # Mandate failure retried immediately without buffer usually fails
                        p_success = 0.10 if attempt == 1 else 0.04
                    elif "51" in msg_upper or "BALANCE" in msg_upper:
                        # Insufficient funds without delay has lower chance (0.32 max from spec)
                        p_success = 0.22 if attempt == 1 else (0.10 if attempt == 2 else 0.04)
                    else:
                        # 3DS timeout immediate retry
                        p_success = 0.25 if attempt == 1 else (0.10 if attempt == 2 else 0.05)

                    roll = self.rng.random()
                    if roll <= p_success:
                        recovered = True
                        break

            if recovered:
                recovered_count += 1
                amount_recovered += txn.amount

            breakdown.append({
                "transaction_id": txn.transaction_id,
                "amount": txn.amount,
                "is_hard_decline": is_hard,
                "attempts_used": attempts,
                "outcome": "RECOVERED" if recovered else "FAILED",
            })

        recovery_rate = (recovered_count / total_txns) if total_txns > 0 else 0.0

        logger.info(
            f"Baseline Runner completed: {recovered_count}/{total_txns} recovered "
            f"({recovery_rate*100:.1f}%), ₹{amount_recovered:,.0f} recovered. "
            f"Wasted hard decline retries: {wasted_hard_retries}"
        )

        return {
            "total_transactions": total_txns,
            "processed_count": total_txns,
            "recovered_count": recovered_count,
            "failed_count": total_txns - recovered_count,
            "recovery_rate": round(recovery_rate, 4),
            "amount_recovered": round(amount_recovered, 2),
            "total_at_risk_amount": round(total_at_risk, 2),
            "escalated_count": 0,  # Baseline never escalates intelligently
            "guardrail_blocks_count": 0,
            "guardrail_violations_count": wasted_hard_retries,
            "contact_attempts": 0,  # Baseline sends 0 nudges
            "wasted_hard_decline_retries": wasted_hard_retries,
            "breakdown": breakdown,
        }
