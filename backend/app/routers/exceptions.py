from typing import List
from fastapi import APIRouter
from app.models.audit_log import AuditLog
from app.services.audit_logger import audit_logger

router = APIRouter(prefix="/api", tags=["exceptions"])


@router.get("/exceptions", response_model=List[AuditLog])
def get_escalated_exceptions():
    """
    Retrieves all transactions that failed safety guardrails or were escalated
    to the human exception queue with their deterministic reasons.
    """
    return audit_logger.get_exceptions()
