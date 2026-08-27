from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field


class Transaction(BaseModel):
    transaction_id: str = Field(..., description="Unique transaction ID e.g. txn_001")
    amount: float = Field(..., description="Transaction amount in INR")
    currency: str = Field(default="INR", description="Currency code (INR)")
    raw_gateway_message: str = Field(..., description="UNSTRUCTURED text from gateway")
    customer_id: str = Field(..., description="Customer identifier")
    customer_phone: str = Field(..., description="Customer phone number")
    customer_language_pref: Literal["en", "hi", "hinglish"] = Field(..., description="Language preference")
    timestamp: datetime = Field(..., description="Failure/event timestamp")
    channel: Literal["checkout", "subscription"] = Field(..., description="Payment channel")
    prior_response_pattern: Literal["responsive", "slow", "silent"] = Field(..., description="Historical responsiveness")
    retry_count: int = Field(default=0, ge=0, description="Number of previous retries")
    status: Literal["failed", "abandoned", "pending"] = Field(..., description="Transaction status")
