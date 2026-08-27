from typing import List, Dict, Any
from fastapi import APIRouter, HTTPException, status
from app.models.audit_log import AuditLog
from app.services.audit_logger import audit_logger
from app.services.baseline_runner import BaselineRunner
from app.routers.batch import load_transactions_from_disk, LATEST_BASELINE_METRICS

router = APIRouter(prefix="/api", tags=["audit", "metrics"])


@router.get("/audit", response_model=List[AuditLog])
def get_all_audit_logs():
    """Returns all audit logs for the most recent run."""
    return audit_logger.get_all()


@router.get("/audit/{transaction_id}", response_model=AuditLog)
def get_audit_log_by_transaction_id(transaction_id: str):
    """Retrieves full audit trail for a specific transaction."""
    entry = audit_logger.get_by_id(transaction_id)
    if not entry:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Audit trail for transaction '{transaction_id}' not found.",
        )
    return entry


@router.get("/metrics")
def get_comparison_metrics() -> Dict[str, Any]:
    """
    Returns comparative scorecard: Recovery Copilot Agent vs. Naive Baseline.
    Guarantees that both sides are populated.
    """
    transactions = load_transactions_from_disk()
    total_amount = sum(t.amount for t in transactions)

    # Compute agent metrics from audit log
    agent_metrics = audit_logger.compute_agent_metrics(
        total_at_risk_amount=total_amount,
        transactions=transactions
    )

    # Compute baseline metrics if not cached
    from app.routers.batch import LATEST_BASELINE_METRICS
    baseline_metrics = LATEST_BASELINE_METRICS
    if not baseline_metrics:
        runner = BaselineRunner()
        baseline_metrics = runner.run(transactions)

    # Calculate uplift delta
    agent_rate = agent_metrics.get("recovery_rate", 0.0)
    baseline_rate = baseline_metrics.get("recovery_rate", 0.0)
    uplift_pp = round((agent_rate - baseline_rate) * 100, 2)

    agent_rev = agent_metrics.get("amount_recovered", 0.0)
    baseline_rev = baseline_metrics.get("amount_recovered", 0.0)
    revenue_delta = round(max(0.0, agent_rev - baseline_rev), 2)

    return {
        "agent": agent_metrics,
        "baseline": baseline_metrics,
        "uplift_percentage_points": uplift_pp,
        "additional_revenue_recovered": revenue_delta,
    }
