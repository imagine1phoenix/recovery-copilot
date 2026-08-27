from datetime import datetime
from typing import Optional, Literal, Dict, Any
from pydantic import BaseModel, Field

from app.models.diagnosis import Diagnosis
from app.models.decision import Decision


class AuditLog(BaseModel):
    transaction_id: str
    timestamp: datetime
    raw_gateway_message: str
    diagnosis: Diagnosis
    guardrail_checks: Dict[str, Any] = Field(
        ...,
        description="{retry_count, max_limit, is_hard_decline, cooldown_passed, status/passed, reason}"
    )
    decision: Decision
    razorpay_action_ref: Optional[str] = Field(default=None, description="e.g. payment_link_id (plink_xxx)")
    payment_link_url: Optional[str] = Field(default=None, description="Payment short URL e.g. https://rzp.io/i/xxx")
    nudge_message_sent: Optional[str] = Field(default=None, description="Rendered nudge message sent to user")
    outcome: Literal["RECOVERED", "FAILED", "PENDING", "ESCALATED"]
