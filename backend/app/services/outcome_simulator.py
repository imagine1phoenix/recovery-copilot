import random
from typing import Dict, Tuple, Optional
from app.config import settings
from app.models.diagnosis import Diagnosis
from app.models.decision import Decision
from app.utils.logger import logger


class OutcomeSimulator:
    """
    Probabilistic outcome model based on empirical payment recovery rates.
    Seeded with OUTCOME_SIMULATOR_SEED (default 42) for 100% deterministic test reproducibility.
    """

    RECOVERY_PROBABILITIES: Dict[Tuple[str, str], float] = {
        ("SOFT_DECLINE_INSUFFICIENT_FUNDS", "SCHEDULED_RETRY_WITH_NUDGE"): 0.62,
        ("SOFT_DECLINE_INSUFFICIENT_FUNDS", "IMMEDIATE_RETRY"): 0.32,
        ("SOFT_DECLINE_3DS_TIMEOUT", "SCHEDULED_RETRY_WITH_NUDGE"): 0.58,
        ("SOFT_DECLINE_3DS_TIMEOUT", "IMMEDIATE_RETRY"): 0.35,
        ("CHECKOUT_ABANDONMENT", "NUDGE_ONLY"): 0.28,
        ("SUBSCRIPTION_MANDATE_FAILURE", "SCHEDULED_RETRY_WITH_NUDGE"): 0.55,
        # HARD_DECLINE_* -> always 0.0
    }

    def __init__(self, seed: Optional[int] = None):
        self.seed = seed if seed is not None else settings.OUTCOME_SIMULATOR_SEED
        self.rng = random.Random(self.seed)

    def reset(self, seed: Optional[int] = None):
        """Resets the random number generator to maintain deterministic runs."""
        self.seed = seed if seed is not None else settings.OUTCOME_SIMULATOR_SEED
        self.rng = random.Random(self.seed)

    def simulate_outcome(self, diagnosis: Diagnosis, decision: Decision) -> str:
        """
        Returns 'RECOVERED', 'FAILED', or 'ESCALATED' based on seeded probability.
        Hard declines always yield 'ESCALATED' / 'FAILED' with probability 0.0.
        """
        if decision.action == "ESCALATE_TO_EXCEPTION" or diagnosis.root_cause.startswith("HARD_DECLINE_"):
            return "ESCALATED"

        key = (diagnosis.root_cause, decision.action)
        # Default probability if combination not explicitly mapped
        probability = self.RECOVERY_PROBABILITIES.get(key, 0.20)

        # Roll seeded random value
        roll = self.rng.random()
        outcome = "RECOVERED" if roll <= probability else "FAILED"
        logger.info(
            f"Simulated outcome for {decision.transaction_id} ({key}): "
            f"P={probability:.2f}, Roll={roll:.3f} -> {outcome}"
        )
        return outcome
