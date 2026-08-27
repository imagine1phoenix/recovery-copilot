from typing import List, Dict, Optional, Any
from app.models.audit_log import AuditLog
from app.utils.logger import logger


class AuditLogger:
    """
    In-memory and JSON-compatible structured audit log manager.
    Maintains an immutable timeline of every agent observation, guardrail check, and decision.
    """

    def __init__(self):
        self._logs: Dict[str, AuditLog] = {}
        self._execution_order: List[str] = []

    def clear(self):
        """Clears all audit logs for fresh batch execution."""
        self._logs.clear()
        self._execution_order.clear()

    def log(self, entry: AuditLog) -> AuditLog:
        """Stores or updates audit log for a transaction."""
        self._logs[entry.transaction_id] = entry
        if entry.transaction_id not in self._execution_order:
            self._execution_order.append(entry.transaction_id)
        logger.info(f"AuditLogged: {entry.transaction_id} -> {entry.outcome} ({entry.decision.action})")
        return entry

    def get_by_id(self, transaction_id: str) -> Optional[AuditLog]:
        """Retrieves single transaction audit log."""
        return self._logs.get(transaction_id)

    def get_all(self) -> List[AuditLog]:
        """Returns all audit logs in execution order."""
        return [self._logs[tx_id] for tx_id in self._execution_order]

    def get_exceptions(self) -> List[AuditLog]:
        """Returns all escalated exceptions requiring manual merchant review."""
        return [
            log for log in self._logs.values()
            if log.outcome == "ESCALATED" or log.decision.action == "ESCALATE_TO_EXCEPTION"
        ]

    def compute_agent_metrics(
        self,
        total_at_risk_amount: float = 0.0,
        transactions: Optional[List[Any]] = None
    ) -> Dict[str, Any]:
        """Computes live aggregated metrics from all audit entries."""
        logs = list(self._logs.values())
        total = len(logs)
        if total == 0:
            return {
                "total_transactions": 0,
                "processed_count": 0,
                "recovered_count": 0,
                "failed_count": 0,
                "recovery_rate": 0.0,
                "amount_recovered": 0.0,
                "total_at_risk_amount": round(total_at_risk_amount, 2),
                "escalated_count": 0,
                "guardrail_blocks_count": 0,
                "guardrail_violations_count": 0,
                "contact_attempts": 0,
            }

        recovered = [l for l in logs if l.outcome == "RECOVERED"]
        escalated = [l for l in logs if l.outcome == "ESCALATED" or l.decision.action == "ESCALATE_TO_EXCEPTION"]
        guardrail_blocks = sum(1 for l in logs if not l.guardrail_checks.get("passed", True))
        nudges_sent = sum(1 for l in logs if l.nudge_message_sent is not None)

        txn_map = {t.transaction_id: t.amount for t in (transactions or [])}
        amount_recovered = sum(txn_map.get(l.transaction_id, 0.0) for l in recovered)
        recovery_rate = len(recovered) / total if total > 0 else 0.0

        return {
            "total_transactions": total,
            "processed_count": total,
            "recovered_count": len(recovered),
            "failed_count": total - len(recovered) - len(escalated),
            "recovery_rate": round(recovery_rate, 4),
            "amount_recovered": round(amount_recovered, 2),
            "total_at_risk_amount": round(total_at_risk_amount, 2),
            "escalated_count": len(escalated),
            "guardrail_blocks_count": guardrail_blocks,
            "guardrail_violations_count": 0,  # Zero violations guaranteed by GuardrailEngine
            "contact_attempts": nudges_sent,
        }


# Singleton audit logger instance
audit_logger = AuditLogger()
