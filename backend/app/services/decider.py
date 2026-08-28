from typing import Optional, Dict, Any
from app.models.transaction import Transaction
from app.models.diagnosis import Diagnosis
from app.models.decision import Decision
from app.integrations.claude_client import ClaudeClient
from app.services.kill_switch import kill_switch_manager
from app.utils.logger import logger


DECIDER_PROMPT_TEMPLATE = """You are a payment recovery strategy expert for Indian digital merchants.
Evaluate this payment diagnosis and customer profile to decide the best recovery action and timing.

Transaction ID: {transaction_id}
Amount: ₹{amount}
Channel: {channel}
Root Cause: {root_cause}
Customer Responsiveness: {response_pattern}
Previous Retries: {retry_count} of 3
Customer Language: {language_pref}

Choose the optimal action from:
- IMMEDIATE_RETRY (for transient timeouts with responsive customers)
- SCHEDULED_RETRY_WITH_NUDGE (for insufficient funds, mandate issues, or delayed OTP re-attempts)
- NUDGE_ONLY (for cart and checkout abandonment)
- ESCALATE_TO_EXCEPTION (if unrecoverable)

Respond ONLY with valid JSON matching this schema:
{{
  "action": "<IMMEDIATE_RETRY | SCHEDULED_RETRY_WITH_NUDGE | NUDGE_ONLY | ESCALATE_TO_EXCEPTION>",
  "scheduled_delay_seconds": <integer seconds, e.g. 0, 1800, 21600>,
  "nudge_channel": "<whatsapp_sim | sms_sim | none>",
  "nudge_language": "<en | hi | hinglish>",
  "nudge_tone": "<gentle | firm | final>",
  "reasoning": "<one or two sentence explanation>",
  "confidence": <0.0-1.0>
}}"""


class DeciderService:
    """Combines LLM strategic reasoning with deterministic guardrail limits."""

    def __init__(self, claude_client: Optional[ClaudeClient] = None):
        self.claude_client = claude_client or ClaudeClient()

    async def decide(
        self,
        transaction: Transaction,
        diagnosis: Diagnosis,
        guardrail_result: Dict[str, Any],
    ) -> Decision:
        """
        If Kill Switch active -> immediately return ESCALATE_TO_EXCEPTION.
        If guardrail failed -> return ESCALATE_TO_EXCEPTION decision.
        Otherwise, use LLM to choose action + timing based on root_cause,
        prior_response_pattern, and amount tier.
        """
        # Emergency Kill Switch check (Layer 4 Fail-safe)
        if kill_switch_manager.is_active:
            kill_switch_manager.record_diversion()
            logger.warning(
                f"[KILL SWITCH ROUTED] Transaction {transaction.transaction_id} diverted to human review queue."
            )
            return Decision(
                transaction_id=transaction.transaction_id,
                action="ESCALATE_TO_EXCEPTION",
                scheduled_delay_seconds=0,
                nudge_channel="none",
                nudge_language=None,
                nudge_tone=None,
                reasoning="🚨 EMERGENCY KILL SWITCH ENGAGED: Human operator initiated safety override. All autonomous AI actions suspended. Transaction safely routed to Human Exception Review.",
                confidence=1.0,
            )

        # Hard deterministic override: if guardrails failed, NEVER allow retries or nudges
        if not guardrail_result.get("passed", True):
            reason = guardrail_result.get("reason", "Violated deterministic safety guardrails")
            logger.info(f"Decider escalating {transaction.transaction_id} due to guardrail rejection: {reason}")
            return Decision(
                transaction_id=transaction.transaction_id,
                action="ESCALATE_TO_EXCEPTION",
                scheduled_delay_seconds=0,
                nudge_channel="none",
                nudge_language=None,
                nudge_tone=None,
                reasoning=f"Guardrail rejection: {reason}",
                confidence=1.0,
            )

        # Tone mapping based on attempt count
        if transaction.retry_count == 0:
            suggested_tone = "gentle"
        elif transaction.retry_count == 1:
            suggested_tone = "firm"
        else:
            suggested_tone = "final"

        if not self.claude_client.is_mock:
            try:
                prompt = DECIDER_PROMPT_TEMPLATE.format(
                    transaction_id=transaction.transaction_id,
                    amount=f"{transaction.amount:,.2f}",
                    channel=transaction.channel,
                    root_cause=diagnosis.root_cause,
                    response_pattern=transaction.prior_response_pattern,
                    retry_count=transaction.retry_count,
                    language_pref=transaction.customer_language_pref,
                )
                raw_decision = await self.claude_client.generate_json(
                    prompt=prompt,
                    system="You are an expert payment recovery decider. Return ONLY raw JSON."
                )
                raw_decision["transaction_id"] = transaction.transaction_id

                # Sanity check: verify action is valid
                valid_actions = {
                    "IMMEDIATE_RETRY",
                    "SCHEDULED_RETRY_WITH_NUDGE",
                    "NUDGE_ONLY",
                    "ESCALATE_TO_EXCEPTION"
                }
                if raw_decision.get("action") not in valid_actions:
                    raw_decision["action"] = "SCHEDULED_RETRY_WITH_NUDGE"

                return Decision(**raw_decision)
            except Exception as e:
                logger.warning(f"Decider LLM error ({e}), falling back to deterministic heuristic.")

        # Deterministic strategy matrix
        return self._heuristic_decision(transaction, diagnosis, suggested_tone)

    def _heuristic_decision(
        self,
        transaction: Transaction,
        diagnosis: Diagnosis,
        tone: str
    ) -> Decision:
        cause = diagnosis.root_cause
        lang = transaction.customer_language_pref
        channel = "sms_sim" if transaction.prior_response_pattern == "silent" else "whatsapp_sim"

        if cause == "SOFT_DECLINE_INSUFFICIENT_FUNDS":
            return Decision(
                transaction_id=transaction.transaction_id,
                action="SCHEDULED_RETRY_WITH_NUDGE",
                scheduled_delay_seconds=21600,  # 6 hours
                nudge_channel=channel,
                nudge_language=lang,
                nudge_tone=tone,  # type: ignore
                reasoning="Customer experienced low balance; delaying 6 hours for fund replenishment before automated retry.",
                confidence=0.88,
            )

        elif cause == "SOFT_DECLINE_3DS_TIMEOUT":
            if transaction.prior_response_pattern == "responsive" and transaction.retry_count == 0:
                return Decision(
                    transaction_id=transaction.transaction_id,
                    action="IMMEDIATE_RETRY",
                    scheduled_delay_seconds=0,
                    nudge_channel="none",
                    nudge_language=lang,
                    nudge_tone=None,
                    reasoning="High customer responsiveness indicates transient 3DS glitch; initiating immediate retry.",
                    confidence=0.91,
                )
            else:
                return Decision(
                    transaction_id=transaction.transaction_id,
                    action="SCHEDULED_RETRY_WITH_NUDGE",
                    scheduled_delay_seconds=1800,  # 30 mins
                    nudge_channel=channel,
                    nudge_language=lang,
                    nudge_tone=tone,  # type: ignore
                    reasoning="3DS OTP timeout requires giving customer 30 minutes with a reminder nudge.",
                    confidence=0.86,
                )

        elif cause == "CHECKOUT_ABANDONMENT":
            return Decision(
                transaction_id=transaction.transaction_id,
                action="NUDGE_ONLY",
                scheduled_delay_seconds=3600,  # 1 hour
                nudge_channel=channel,
                nudge_language=lang,
                nudge_tone=tone,  # type: ignore
                reasoning="Checkout abandonment resolved via cart recovery nudge with direct payment link.",
                confidence=0.85,
            )

        elif cause == "SUBSCRIPTION_MANDATE_FAILURE":
            return Decision(
                transaction_id=transaction.transaction_id,
                action="SCHEDULED_RETRY_WITH_NUDGE",
                scheduled_delay_seconds=43200,  # 12 hours
                nudge_channel=channel,
                nudge_language=lang,
                nudge_tone=tone,  # type: ignore
                reasoning="Subscription mandate failure scheduled with 12h buffer to notify user before auto-retry.",
                confidence=0.87,
            )

        else:
            return Decision(
                transaction_id=transaction.transaction_id,
                action="ESCALATE_TO_EXCEPTION",
                scheduled_delay_seconds=0,
                nudge_channel="none",
                nudge_language=None,
                nudge_tone=None,
                reasoning="Unclassified failure cause escalated for manual merchant investigation.",
                confidence=0.75,
            )
