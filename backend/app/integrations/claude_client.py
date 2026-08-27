import json
import re
from typing import Dict, Any, Optional
import anthropic
from app.config import settings
from app.utils.logger import logger


class ClaudeClient:
    """Wrapper around Anthropic's Claude API with resilience fallback for offline/demo mode."""

    def __init__(self, api_key: Optional[str] = None, model: Optional[str] = None):
        self.api_key = api_key or settings.ANTHROPIC_API_KEY
        self.model = model or settings.CLAUDE_MODEL
        self.is_mock = (
            not self.api_key
            or self.api_key.startswith("sk-ant-mock")
            or self.api_key == "sk-ant-xxx"
        )
        if not self.is_mock:
            self.client = anthropic.AsyncAnthropic(api_key=self.api_key)
        else:
            self.client = None
            logger.info("ClaudeClient initialized in deterministic SIMULATION / MOCK mode.")

    async def generate_json(self, prompt: str, system: Optional[str] = None) -> Dict[str, Any]:
        """Sends prompt to Claude and parses the JSON response. Falls back to deterministic heuristic if mock."""
        if not self.is_mock and self.client:
            try:
                response = await self.client.messages.create(
                    model=self.model,
                    max_tokens=500,
                    temperature=0.0,
                    system=system or "You are an expert payment recovery AI. Respond only in valid JSON.",
                    messages=[{"role": "user", "content": prompt}],
                )
                text_response = response.content[0].text.strip()
                # Extract JSON block if wrapped in markdown formatting
                json_match = re.search(r"\{.*\}", text_response, re.DOTALL)
                if json_match:
                    return json.loads(json_match.group(0))
                return json.loads(text_response)
            except Exception as e:
                logger.warning(f"Live Anthropic API call failed ({e}). Falling back to simulation logic.")
                return self._mock_diagnosis_or_decision(prompt)
        else:
            return self._mock_diagnosis_or_decision(prompt)

    async def generate_text(self, prompt: str, system: Optional[str] = None) -> str:
        """Generates raw text (e.g. for Hinglish nudges)."""
        if not self.is_mock and self.client:
            try:
                response = await self.client.messages.create(
                    model=self.model,
                    max_tokens=250,
                    temperature=0.3,
                    system=system or "You are an expert customer communication assistant for Indian merchants.",
                    messages=[{"role": "user", "content": prompt}],
                )
                return response.content[0].text.strip()
            except Exception as e:
                logger.warning(f"Live Anthropic text generation failed ({e}). Falling back to mock template.")
                return self._mock_message_generation(prompt)
        else:
            return self._mock_message_generation(prompt)

    def _mock_diagnosis_or_decision(self, prompt: str) -> Dict[str, Any]:
        """Deterministic semantic parser matching Claude's behavior for offline runs and automated test suites."""
        # Extract the actual raw gateway message from the prompt to avoid matching keywords inside schema instructions
        msg_match = re.search(r'Raw Gateway Message:\s*"(.*?)"', prompt, re.DOTALL)
        if msg_match:
            target_text = msg_match.group(1).lower()
        else:
            target_text = prompt.lower()

        # Hard Declines: Fraud / Stolen Card
        if any(w in target_text for w in ["stolen", "fraud", "risk_reject", "blacklisted", "suspicious geolocation", "rule f-"]):
            return {
                "root_cause": "HARD_DECLINE_FRAUD",
                "is_recoverable": False,
                "confidence_score": 0.95,
                "llm_reasoning": "Transaction was blocked by issuer fraud engine or marked stolen.",
            }

        # Hard Declines: Invalid Card / Expired / CVV
        if any(w in target_text for w in ["luhn", "invalid_card", "expired_card", "card_not_found", "invalid_cvv", "inactive_card", "cancelled"]):
            return {
                "root_cause": "HARD_DECLINE_INVALID_CARD",
                "is_recoverable": False,
                "confidence_score": 0.92,
                "llm_reasoning": "Instrument failure: card number, CVV or expiration date is invalid.",
            }

        # Checkout Abandonment
        if any(w in target_text for w in ["abandoned", "session_idle", "dropout", "payment_method_select_cancel", "left idle", "dropped_before"]):
            return {
                "root_cause": "CHECKOUT_ABANDONMENT",
                "is_recoverable": True,
                "confidence_score": 0.84,
                "llm_reasoning": "User dropped out during checkout before completing payment initiation.",
            }

        # Subscription Mandate Failure
        if any(w in target_text for w in ["mandate", "si debit", "e_mandate", "nach", "autopay", "standing_instruction"]):
            return {
                "root_cause": "SUBSCRIPTION_MANDATE_FAILURE",
                "is_recoverable": True,
                "confidence_score": 0.87,
                "llm_reasoning": "Recurring e-mandate debit failed due to mandate limit or inactive authorization.",
            }

        # Soft Declines: Insufficient Funds
        if any(w in target_text for w in ["insufficient", "balance", "decline_code: 51", "err_51", "u30", "hdfc_err_bal", "not enough funds", "err 51"]):
            return {
                "root_cause": "SOFT_DECLINE_INSUFFICIENT_FUNDS",
                "is_recoverable": True,
                "confidence_score": 0.89,
                "llm_reasoning": "Issuer declined debit due to temporary low balance in linked account.",
            }

        # Soft Declines: 3DS Timeout / Network
        if any(w in target_text for w in ["3ds", "otp", "acs_timeout", "acs", "timeout", "timed out", "unresponsive", "gateway_timeout"]):
            return {
                "root_cause": "SOFT_DECLINE_3DS_TIMEOUT",
                "is_recoverable": True,
                "confidence_score": 0.88,
                "llm_reasoning": "Customer did not complete two-factor authentication before issuer session expired.",
            }

        # Unknown / Unresolvable
        return {
            "root_cause": "UNKNOWN",
            "is_recoverable": False,
            "confidence_score": 0.35,
            "llm_reasoning": "Unrecognized gateway error payload with insufficient diagnostic signals.",
        }

    def _mock_message_generation(self, prompt: str) -> str:
        """Deterministic Hinglish / Hindi / English templates for simulated notifications."""
        prompt_lower = prompt.lower()
        
        # Extract amount if present in prompt
        amount_match = re.search(r"₹([\d,]+)", prompt)
        amount_str = f"₹{amount_match.group(1)}" if amount_match else "₹1,499"

        if "hinglish" in prompt_lower:
            if "gentle" in prompt_lower or "attempt #1" in prompt_lower or "abandonment" in prompt_lower:
                return f"Namaste! Aapka {amount_str} ka payment incomplete reh gaya. Complete karne ke liye click karein: {{payment_link}}"
            elif "firm" in prompt_lower or "attempt #2" in prompt_lower:
                return f"Reminder: Aapka {amount_str} ka order pending hai. Service uninterrupted rakhne ke liye pay karein: {{payment_link}}"
            else: # final / attempt #3
                return f"Final notice: Aapka {amount_str} ka transaction fail hua hai. Order cancel hone se pehle pay karein: {{payment_link}}"
        elif "hi" in prompt_lower:
            return f"नमस्ते! आपका {amount_str} का भुगतान अधूरा है। कृपया दिए गए लिंक पर जाकर पूरा करें: {{payment_link}}"
        else: # en
            if "gentle" in prompt_lower:
                return f"Hi! Your payment of {amount_str} is pending. Complete your order here: {{payment_link}}"
            elif "firm" in prompt_lower:
                return f"Payment Reminder: Your {amount_str} transaction was declined. Retry securely here: {{payment_link}}"
            else:
                return f"Final Notice: Complete your {amount_str} payment now to avoid order cancellation: {{payment_link}}"
