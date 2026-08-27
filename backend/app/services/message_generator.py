import re
from typing import Optional
from app.models.transaction import Transaction
from app.models.decision import Decision
from app.integrations.claude_client import ClaudeClient
from app.utils.logger import logger

HINGLISH_PROMPT_TEMPLATE = """Generate a {tone} payment reminder in Hinglish (Hindi written in Roman script mixed with English) for an Indian customer.

Context:
- Amount: ₹{amount}
- Failure reason: {root_cause}
- This is attempt #{retry_count} of 3

Rules:
- Under 160 characters
- Polite, never harassing
- Include payment link placeholder: {{payment_link}}
- Culturally appropriate for Indian customers

Respond with ONLY the message text, no explanations."""

HINDI_PROMPT_TEMPLATE = """Generate a {tone} payment reminder in pure Hindi (Devanagari script) for an Indian customer.

Context:
- Amount: ₹{amount}
- Failure reason: {root_cause}
- This is attempt #{retry_count} of 3

Rules:
- Under 160 characters
- Include payment link placeholder: {{payment_link}}

Respond with ONLY the message text, no explanations."""

ENGLISH_PROMPT_TEMPLATE = """Generate a {tone} payment reminder in English for an Indian customer.

Context:
- Amount: ₹{amount}
- Failure reason: {root_cause}
- This is attempt #{retry_count} of 3

Rules:
- Under 160 characters
- Include payment link placeholder: {{payment_link}}

Respond with ONLY the message text, no explanations."""


class MessageGenerator:
    """Generates tone-matched, multilingual recovery nudges strictly constrained to under 160 characters."""

    def __init__(self, claude_client: Optional[ClaudeClient] = None):
        self.claude_client = claude_client or ClaudeClient()

    async def generate(self, transaction: Transaction, decision: Decision) -> Optional[str]:
        """Generates nudge in decision.nudge_language with specified tone, guaranteed under 160 chars."""
        # If action requires no nudge, return None
        if decision.action in ["IMMEDIATE_RETRY", "ESCALATE_TO_EXCEPTION"] or decision.nudge_channel == "none":
            return None

        tone = decision.nudge_tone or "gentle"
        lang = decision.nudge_language or transaction.customer_language_pref
        amount_formatted = f"{transaction.amount:,.0f}"
        retry_attempt = min(transaction.retry_count + 1, 3)

        if not self.claude_client.is_mock:
            try:
                if lang == "hi":
                    prompt_tpl = HINDI_PROMPT_TEMPLATE
                elif lang == "en":
                    prompt_tpl = ENGLISH_PROMPT_TEMPLATE
                else:
                    prompt_tpl = HINGLISH_PROMPT_TEMPLATE

                prompt = prompt_tpl.format(
                    tone=tone,
                    amount=amount_formatted,
                    root_cause=decision.reasoning,
                    retry_count=retry_attempt,
                )

                raw_msg = await self.claude_client.generate_text(
                    prompt=prompt,
                    system="You are a payments recovery messaging assistant. Keep output strictly under 160 characters."
                )
                clean_msg = raw_msg.strip().replace('"', '').replace("'", "")
                return self._enforce_length_and_placeholder(clean_msg, amount_formatted, lang, tone)
            except Exception as e:
                logger.warning(f"MessageGenerator LLM failed ({e}), falling back to deterministic template.")

        # Deterministic tone-matched fallback
        return self._fallback_template(amount_formatted, lang, tone, retry_attempt)

    def _fallback_template(self, amount: str, lang: str, tone: str, attempt: int) -> str:
        """Deterministic, verified < 160 character message templates."""
        if lang == "hi":
            if tone == "gentle":
                msg = f"नमस्ते! आपका ₹{amount} का भुगतान अधूरा है। पूरा करने के लिए क्लिक करें: {{payment_link}}"
            elif tone == "firm":
                msg = f"स्मरण: ₹{amount} का ऑर्डर पेंडिंग है। सेवा जारी रखने के लिए भुगतान करें: {{payment_link}}"
            else:
                msg = f"अंतिम सूचना: ₹{amount} का भुगतान तुरंत करें अन्यथा ऑर्डर रद्द हो जाएगा: {{payment_link}}"
        elif lang == "en":
            if tone == "gentle":
                msg = f"Hi! Your ₹{amount} payment is pending. Complete your order securely here: {{payment_link}}"
            elif tone == "firm":
                msg = f"Reminder: ₹{amount} transaction incomplete (attempt {attempt}/3). Retry here: {{payment_link}}"
            else:
                msg = f"Final Notice: Complete your ₹{amount} payment now to avoid cancellation: {{payment_link}}"
        else:  # hinglish
            if tone == "gentle":
                msg = f"Namaste! Aapka ₹{amount} ka payment incomplete reh gaya. Complete karne ke liye click karein: {{payment_link}}"
            elif tone == "firm":
                msg = f"Reminder: Aapka ₹{amount} ka order pending hai (Attempt {attempt}/3). Abhi pay karein: {{payment_link}}"
            else:
                msg = f"Final Notice: Order cancel hone se pehle ₹{amount} ka payment complete karein: {{payment_link}}"

        return self._enforce_length_and_placeholder(msg, amount, lang, tone)

    def _enforce_length_and_placeholder(self, msg: str, amount: str, lang: str, tone: str) -> str:
        """Ensures {payment_link} is present and string is strictly <= 160 chars."""
        if "{payment_link}" not in msg:
            msg = f"{msg} {{payment_link}}"

        if len(msg) <= 160:
            return msg

        # If LLM exceeded 160 chars, safely truncate before {payment_link}
        placeholder = " {payment_link}"
        available_len = 160 - len(placeholder)
        truncated = msg.replace("{payment_link}", "").strip()[:available_len]
        final_msg = f"{truncated}{placeholder}"
        return final_msg[:160]
