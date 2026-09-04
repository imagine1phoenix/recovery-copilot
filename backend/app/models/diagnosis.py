from typing import Literal, List, Optional
from pydantic import BaseModel, Field


class Diagnosis(BaseModel):
    transaction_id: str
    root_cause: Literal[
        "SOFT_DECLINE_INSUFFICIENT_FUNDS",
        "SOFT_DECLINE_3DS_TIMEOUT",
        "HARD_DECLINE_FRAUD",
        "HARD_DECLINE_INVALID_CARD",
        "CHECKOUT_ABANDONMENT",
        "SUBSCRIPTION_MANDATE_FAILURE",
        "UNKNOWN"
    ]
    is_recoverable: bool
    confidence_score: float = Field(..., ge=0.0, le=1.0)
    llm_reasoning: str = Field(..., description="Short explanation of diagnosis")
    key_factors: List[str] = Field(
        default_factory=list,
        description="Key diagnostic signals and factors contributing to the classification"
    )
