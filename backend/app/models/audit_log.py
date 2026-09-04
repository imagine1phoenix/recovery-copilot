from datetime import datetime
from typing import Optional, Literal, Dict, Any
from pydantic import BaseModel, Field

from app.models.diagnosis import Diagnosis
from app.models.decision import Decision


class AuditLog(BaseModel):
    transaction_id: str
    amount: Optional[float] = Field(default=None, description="Transaction amount in INR")
    timestamp: datetime
    raw_gateway_message: str
    diagnosis: Diagnosis
    guardrail_checks: Dict[str, Any] = Field(
        ...,
        description="{retry_count, max_limit, is_hard_decline, cooldown_passed, status/passed, reason}"
    )
    decision: Decision
    razorpay_action_ref: Optional[str] = Field(default=None, description="e.g. payment_link_id (plink_xxx)")
    razorpay_payment_id: Optional[str] = Field(default=None, description="Payment capture ID e.g. pay_xxx from webhook")
    webhook_verified_at: Optional[datetime] = Field(default=None, description="Timestamp when payment webhook confirmed receipt")
    payment_link_url: Optional[str] = Field(default=None, description="Payment short URL e.g. https://rzp.io/i/xxx")
    whatsapp_deep_link: Optional[str] = Field(default=None, description="Pre-filled click-to-chat WhatsApp deep link e.g. https://wa.me/919876543210?text=...")
    voice_script: Optional[str] = Field(default=None, description="Hinglish conversational voice agent IVR script")
    nudge_message_sent: Optional[str] = Field(default=None, description="Rendered nudge message sent to user")
    outcome: Literal["RECOVERED", "FAILED", "PENDING", "ESCALATED"]
