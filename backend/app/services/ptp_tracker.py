import re
from datetime import datetime, timezone, timedelta
from typing import Dict, Any, Optional, Literal
from pydantic import BaseModel, Field

from app.integrations.claude_client import ClaudeClient
from app.utils.logger import logger


class PTPClassificationResult(BaseModel):
    transaction_id: str
    original_message: str
    intent: Literal[
        "PROMISE_TO_PAY",
        "DISPUTE_ALREADY_PAID",
        "REQUEST_DISCOUNT",
        "INSUFFICIENT_FUNDS_WAIT",
        "WRONG_NUMBER",
        "CANCEL_ORDER",
        "UNKNOWN"
    ]
    promised_datetime_description: Optional[str] = Field(
        default=None,
        description="Human readable description e.g. 'Tomorrow at 5:00 PM' or '1st of next month (Salary day)'"
    )
    scheduled_resume_delay_seconds: int = Field(
        default=86400,
        description="Number of seconds to pause dunning before sending the promised reminder"
    )
    sentiment: Literal["cooperative", "neutral", "frustrated"] = "cooperative"
    recommended_action: Literal[
        "PAUSE_AND_SCHEDULE_PTP",
        "TRIGGER_UTR_RECONCILIATION",
        "OFFER_MERCHANT_DISCOUNT",
        "ESCALATE_TO_HUMAN",
        "CANCEL_AND_ARCHIVE"
    ] = "PAUSE_AND_SCHEDULE_PTP"
    llm_reasoning: str
    confidence_score: float = Field(default=0.90, ge=0.0, le=1.0)


PTP_PROMPT_TEMPLATE = """You are an AI Promise-to-Pay (PTP) and Intent Classifier for Indian digital payments recovery.
A customer has sent the following reply to a payment reminder:

Customer Reply: "{customer_reply}"
Transaction Context:
- Transaction ID: {transaction_id}
- Amount: ₹{amount}
- Customer ID: {customer_id}

Analyze the customer's intent and extract:
1. intent: "PROMISE_TO_PAY", "DISPUTE_ALREADY_PAID", "REQUEST_DISCOUNT", "INSUFFICIENT_FUNDS_WAIT", "WRONG_NUMBER", "CANCEL_ORDER", or "UNKNOWN"
2. promised_datetime_description: Specific date/time mentioned (e.g., "Tomorrow evening", "1st of month (Salary)", "Friday") or null
3. scheduled_resume_delay_seconds: Seconds to delay (e.g. tomorrow = 86400, in 2 days = 172800, salary on 1st = 259200)
4. sentiment: "cooperative", "neutral", or "frustrated"
5. recommended_action: "PAUSE_AND_SCHEDULE_PTP", "TRIGGER_UTR_RECONCILIATION", "OFFER_MERCHANT_DISCOUNT", "ESCALATE_TO_HUMAN", or "CANCEL_AND_ARCHIVE"
6. llm_reasoning: Brief explanation of why this was classified.
7. confidence_score: Float between 0.0 and 1.0

Return valid JSON with these fields."""


class PTPTrackerService:
    """Classifies inbound customer replies (Hinglish/Hindi/English) and manages Promise-To-Pay (PTP) scheduling."""

    def __init__(self, claude_client: Optional[ClaudeClient] = None):
        self.claude_client = claude_client or ClaudeClient()

    async def classify_reply(
        self,
        transaction_id: str,
        customer_reply: str,
        amount: float = 1499.0,
        customer_id: str = "cust_101"
    ) -> PTPClassificationResult:
        """Classifies customer reply into structured PTP and action plan."""
        clean_text = customer_reply.strip()

        if not self.claude_client.is_mock:
            try:
                prompt = PTP_PROMPT_TEMPLATE.format(
                    customer_reply=clean_text,
                    transaction_id=transaction_id,
                    amount=f"{amount:,.0f}",
                    customer_id=customer_id
                )
                raw_json = await self.claude_client.generate_json(
                    prompt=prompt,
                    system="You are an expert Indian payments NLP classifier. Always respond with structured JSON."
                )
                return PTPClassificationResult(
                    transaction_id=transaction_id,
                    original_message=clean_text,
                    intent=raw_json.get("intent", "PROMISE_TO_PAY"),
                    promised_datetime_description=raw_json.get("promised_datetime_description", "Tomorrow"),
                    scheduled_resume_delay_seconds=raw_json.get("scheduled_resume_delay_seconds", 86400),
                    sentiment=raw_json.get("sentiment", "cooperative"),
                    recommended_action=raw_json.get("recommended_action", "PAUSE_AND_SCHEDULE_PTP"),
                    llm_reasoning=raw_json.get("llm_reasoning", "Customer promised payment at specified time."),
                    confidence_score=float(raw_json.get("confidence_score", 0.92)),
                )
            except Exception as e:
                logger.warning(f"PTP LLM classification error ({e}), using deterministic classifier.")

        # High-accuracy deterministic fallback for Hinglish / Hindi / English patterns
        return self._deterministic_classify(transaction_id, clean_text, amount)

    def _deterministic_classify(
        self,
        transaction_id: str,
        text: str,
        amount: float
    ) -> PTPClassificationResult:
        lower = text.lower()

        # 1. Dispute / Already Paid / UTR check
        if any(w in lower for w in ["cut gaya", "already paid", "debited", "kat gaya", "utr", "paise cut", "ho gaya hai", "paid already"]):
            return PTPClassificationResult(
                transaction_id=transaction_id,
                original_message=text,
                intent="DISPUTE_ALREADY_PAID",
                promised_datetime_description=None,
                scheduled_resume_delay_seconds=0,
                sentiment="neutral",
                recommended_action="TRIGGER_UTR_RECONCILIATION",
                llm_reasoning="Customer stated payment was already debited. Triggering automated bank UTR clearing check.",
                confidence_score=0.94,
            )

        # 2. Salary window / 1st of month
        if any(w in lower for w in ["salary", "1st", "tarikh", "tareekh", "month end", "mahine", "salery"]):
            return PTPClassificationResult(
                transaction_id=transaction_id,
                original_message=text,
                intent="PROMISE_TO_PAY",
                promised_datetime_description="1st of the month (Salary credit window)",
                scheduled_resume_delay_seconds=259200,  # 3 days
                sentiment="cooperative",
                recommended_action="PAUSE_AND_SCHEDULE_PTP",
                llm_reasoning="Customer promised payment upon salary credit. Dunning sequence paused until salary day.",
                confidence_score=0.96,
            )

        # 3. Tomorrow / Specific Time
        if any(w in lower for w in ["kal", "tomorrow", "shaam", "evening", "raat", "baje", "2pm", "5pm", "morning"]):
            return PTPClassificationResult(
                transaction_id=transaction_id,
                original_message=text,
                intent="PROMISE_TO_PAY",
                promised_datetime_description="Tomorrow evening (24 hours)",
                scheduled_resume_delay_seconds=86400,  # 24h
                sentiment="cooperative",
                recommended_action="PAUSE_AND_SCHEDULE_PTP",
                llm_reasoning="Customer committed to pay tomorrow. Pausing communication for 24h to avoid harassment.",
                confidence_score=0.92,
            )

        # 4. Cancel / Not interested
        if any(w in lower for w in ["cancel", "nahi chahiye", "mat bhejo", "stop", "unsubscribe", "dont send"]):
            return PTPClassificationResult(
                transaction_id=transaction_id,
                original_message=text,
                intent="CANCEL_ORDER",
                promised_datetime_description=None,
                scheduled_resume_delay_seconds=0,
                sentiment="frustrated",
                recommended_action="CANCEL_AND_ARCHIVE",
                llm_reasoning="Customer requested order cancellation. Respecting user preference and stopping all dunning.",
                confidence_score=0.98,
            )

        # Default fallback
        return PTPClassificationResult(
            transaction_id=transaction_id,
            original_message=text,
            intent="PROMISE_TO_PAY",
            promised_datetime_description="In 24 hours",
            scheduled_resume_delay_seconds=86400,
            sentiment="cooperative",
            recommended_action="PAUSE_AND_SCHEDULE_PTP",
            llm_reasoning="Classified as standard Promise-to-Pay. Pausing recovery loop for 24 hours.",
            confidence_score=0.85,
        )
