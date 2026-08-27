from typing import Optional, Literal
from pydantic import BaseModel, Field


class Decision(BaseModel):
    transaction_id: str
    action: Literal[
        "IMMEDIATE_RETRY",
        "SCHEDULED_RETRY_WITH_NUDGE",
        "NUDGE_ONLY",
        "ESCALATE_TO_EXCEPTION"
    ]
    scheduled_delay_seconds: int = Field(default=0, ge=0)
    nudge_channel: Optional[Literal["whatsapp_sim", "sms_sim", "none"]] = None
    nudge_language: Optional[Literal["en", "hi", "hinglish"]] = None
    nudge_tone: Optional[Literal["gentle", "firm", "final"]] = None
    reasoning: str
    confidence: float = Field(..., ge=0.0, le=1.0)
