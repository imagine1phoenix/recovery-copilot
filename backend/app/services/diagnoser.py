from typing import Optional
from app.models.transaction import Transaction
from app.models.diagnosis import Diagnosis
from app.integrations.claude_client import ClaudeClient
from app.utils.logger import logger


CLAUDE_DIAGNOSIS_PROMPT_TEMPLATE = """You are a payment failure diagnosis expert. Analyze this raw gateway error message and classify the root cause.

Transaction Amount: ₹{amount}
Channel: {channel}
Raw Gateway Message: "{raw_gateway_message}"

Respond ONLY with valid JSON matching this schema:
{{
  "root_cause": "<one of: SOFT_DECLINE_INSUFFICIENT_FUNDS, SOFT_DECLINE_3DS_TIMEOUT, HARD_DECLINE_FRAUD, HARD_DECLINE_INVALID_CARD, CHECKOUT_ABANDONMENT, SUBSCRIPTION_MANDATE_FAILURE, UNKNOWN>",
  "is_recoverable": <true|false>,
  "confidence_score": <0.0-1.0>,
  "llm_reasoning": "<one sentence explanation>"
}}"""


class DiagnoserService:
    """Uses Claude to parse raw_gateway_message into structured Diagnosis."""

    def __init__(self, claude_client: Optional[ClaudeClient] = None):
        self.claude_client = claude_client or ClaudeClient()

    async def diagnose(self, transaction: Transaction) -> Diagnosis:
        """Invokes Claude with formatted prompt and returns validated Diagnosis model."""
        prompt = CLAUDE_DIAGNOSIS_PROMPT_TEMPLATE.format(
            amount=f"{transaction.amount:,.2f}",
            channel=transaction.channel,
            raw_gateway_message=transaction.raw_gateway_message,
        )

        try:
            raw_data = await self.claude_client.generate_json(
                prompt=prompt,
                system="You are a payment failure diagnosis expert. Output only raw JSON."
            )

            # Ensure transaction_id is present
            raw_data["transaction_id"] = transaction.transaction_id

            # Safe validation of root_cause
            valid_causes = {
                "SOFT_DECLINE_INSUFFICIENT_FUNDS",
                "SOFT_DECLINE_3DS_TIMEOUT",
                "HARD_DECLINE_FRAUD",
                "HARD_DECLINE_INVALID_CARD",
                "CHECKOUT_ABANDONMENT",
                "SUBSCRIPTION_MANDATE_FAILURE",
                "UNKNOWN",
            }
            if raw_data.get("root_cause") not in valid_causes:
                raw_data["root_cause"] = "UNKNOWN"

            # Re-enforce recovery flag consistency if root_cause is hard decline
            if raw_data["root_cause"].startswith("HARD_DECLINE_") or raw_data["root_cause"] == "UNKNOWN":
                raw_data["is_recoverable"] = False

            diagnosis = Diagnosis(**raw_data)
            logger.info(f"Diagnosed {transaction.transaction_id}: {diagnosis.root_cause} (conf: {diagnosis.confidence_score:.2f})")
            return diagnosis

        except Exception as e:
            logger.error(f"Error during diagnosis for {transaction.transaction_id}: {e}")
            return Diagnosis(
                transaction_id=transaction.transaction_id,
                root_cause="UNKNOWN",
                is_recoverable=False,
                confidence_score=0.20,
                llm_reasoning=f"Diagnosis parsing fallback triggered due to error: {str(e)}",
            )
