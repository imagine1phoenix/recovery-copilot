import threading
from datetime import datetime, timezone
from typing import Dict, Any, Optional
from app.utils.logger import logger


class KillSwitchManager:
    """
    Thread-safe Emergency Kill Switch & Human-in-the-Loop Override Manager.
    
    When engaged:
    - All autonomous nudges, retry scheduling, and payment links are halted immediately.
    - 100% of in-flight and incoming transactions are diverted directly to the Human Exception Queue.
    - Zero external communication API calls (WhatsApp, SMS, IVR) are executed.
    - Generates statutory audit trail for regulatory compliance (DPDP Act 2023 / RBI Fair Practices).
    """

    def __init__(self):
        self._lock = threading.Lock()
        self._is_active: bool = False
        self._activated_at: Optional[str] = None
        self._activated_by: str = "Human Operations Lead"
        self._reason: str = "Standard autonomous operation"
        self._diverted_count: int = 0

    @property
    def is_active(self) -> bool:
        with self._lock:
            return self._is_active

    def activate(
        self,
        reason: str = "Emergency pause triggered by Human Operations Lead",
        operator: str = "Human Operations Lead",
    ) -> Dict[str, Any]:
        with self._lock:
            self._is_active = True
            self._activated_at = datetime.now(timezone.utc).isoformat()
            self._activated_by = operator
            self._reason = reason
            logger.warning(
                f"[KILL SWITCH ACTIVATED] Autonomous execution frozen by '{operator}'. Reason: {reason}"
            )
            return self._get_status_unlocked()

    def deactivate(self, operator: str = "Human Operations Lead") -> Dict[str, Any]:
        with self._lock:
            self._is_active = False
            self._activated_at = None
            self._reason = f"Autonomous operations resumed by {operator}"
            logger.info(
                f"[KILL SWITCH DEACTIVATED] Autonomous execution restored by '{operator}'."
            )
            return self._get_status_unlocked()

    def record_diversion(self) -> int:
        with self._lock:
            if self._is_active:
                self._diverted_count += 1
            return self._diverted_count

    def reset_stats(self):
        with self._lock:
            self._diverted_count = 0

    def get_status(self) -> Dict[str, Any]:
        with self._lock:
            return self._get_status_unlocked()

    def _get_status_unlocked(self) -> Dict[str, Any]:
        return {
            "is_active": self._is_active,
            "activated_at": self._activated_at,
            "activated_by": self._activated_by,
            "reason": self._reason,
            "diverted_count": self._diverted_count,
            "policy": "100% Traffic Rerouted to Human Review Queue",
            "regulatory_framework": "DPDP Act 2023 Sec 6(1) & RBI Fair Recovery Practices",
        }


# Global singleton instance
kill_switch_manager = KillSwitchManager()
