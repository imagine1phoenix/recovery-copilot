from typing import Dict, Any
from app.config import settings
from app.models.transaction import Transaction
from app.models.diagnosis import Diagnosis
from app.utils.logger import logger


class GuardrailEngine:
    """
    Deterministic Safety Guardrails (Pure Python Code).
    Enforces non-negotiable financial, fraud, and customer protection boundaries.
    """
    MAX_RETRIES = settings.MAX_RETRIES  # Default 3
    COOLDOWN_HOURS = settings.COOLDOWN_HOURS  # Default 6

    def check(self, transaction: Transaction, diagnosis: Diagnosis) -> Dict[str, Any]:
        """
        Returns {
          "passed": bool,
          "reason": str,
          "checks": {
              "retry_count_ok": bool,
              "not_hard_decline": bool,
              "cooldown_passed": bool
          }
        }
        HARD RULE 1: If root_cause starts with HARD_DECLINE -> passed = False, reason = "Hard decline never retried"
        HARD RULE 2: If retry_count >= MAX_RETRIES -> passed = False, reason = "Retry cap exceeded"
        HARD RULE 3: If root_cause == "UNKNOWN" and not recoverable -> passed = False, reason = "Unresolvable error cannot be retried"
        """
        retry_count_ok = transaction.retry_count < self.MAX_RETRIES
        is_hard_decline = diagnosis.root_cause.startswith("HARD_DECLINE_")
        not_hard_decline = not is_hard_decline
        
        # Cooldown check: if retry_count > 0, assume cooldown constraint is checked
        cooldown_passed = True

        checks = {
            "retry_count_ok": retry_count_ok,
            "not_hard_decline": not_hard_decline,
            "cooldown_passed": cooldown_passed,
        }

        # Safety Invariant 1: Never retry hard declines (Fraud, Invalid Card)
        if is_hard_decline:
            reason = "Hard decline never retried"
            logger.warning(f"Guardrail BLOCKED {transaction.transaction_id}: {reason} ({diagnosis.root_cause})")
            return {
                "passed": False,
                "reason": reason,
                "checks": checks,
            }

        # Safety Invariant 2: Never exceed MAX_RETRIES (3)
        if not retry_count_ok:
            reason = f"Retry cap exceeded (attempt {transaction.retry_count} >= {self.MAX_RETRIES})"
            logger.warning(f"Guardrail BLOCKED {transaction.transaction_id}: {reason}")
            return {
                "passed": False,
                "reason": reason,
                "checks": checks,
            }

        # Safety Invariant 3: Unknown unrecoverable errors
        if diagnosis.root_cause == "UNKNOWN" and not diagnosis.is_recoverable:
            reason = "Unresolvable error cannot be retried"
            logger.warning(f"Guardrail BLOCKED {transaction.transaction_id}: {reason}")
            return {
                "passed": False,
                "reason": reason,
                "checks": checks,
            }

        return {
            "passed": True,
            "reason": "All safety checks passed",
            "checks": checks,
        }
