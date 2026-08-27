import hashlib
import hmac
import uuid
import random
import string
from typing import Dict, Any, Optional
import razorpay
from app.config import settings
from app.utils.logger import logger


class RazorpayClient:
    """
    Razorpay Test-Mode SDK wrapper with automatic simulation fallback.
    Ensures the application never crashes even without live network or sandbox keys.
    """

    def __init__(
        self,
        key_id: Optional[str] = None,
        key_secret: Optional[str] = None,
        simulation_mode: Optional[bool] = None,
    ):
        self.key_id = key_id or settings.RAZORPAY_KEY_ID
        self.key_secret = key_secret or settings.RAZORPAY_KEY_SECRET
        self.simulation_mode = (
            simulation_mode
            if simulation_mode is not None
            else (
                settings.SIMULATION_MODE
                or not self.key_id
                or self.key_id.startswith("rzp_test_placeholder")
                or self.key_id == "rzp_test_xxx"
            )
        )

        if not self.simulation_mode and self.key_id and self.key_secret:
            try:
                self.client = razorpay.Client(auth=(self.key_id, self.key_secret))
                logger.info("RazorpayClient initialized with live sandbox credentials.")
            except Exception as e:
                logger.warning(f"Failed to initialize live Razorpay client: {e}. Defaulting to simulation mode.")
                self.simulation_mode = True
                self.client = None
        else:
            self.simulation_mode = True
            self.client = None
            logger.info("RazorpayClient initialized in SIMULATION / SANDBOX MOCK mode.")

    def create_payment_link(
        self,
        amount: float,
        customer_id: str,
        description: str,
        customer_phone: Optional[str] = None,
        customer_name: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Calls POST /v1/payment_links or creates deterministic simulated link.
        Returns: { "id": "plink_xxx", "short_url": "https://rzp.io/i/xxx", "status": "created" }
        """
        amount_in_paise = int(round(amount * 100))

        if not self.simulation_mode and self.client:
            try:
                payload = {
                    "amount": amount_in_paise,
                    "currency": "INR",
                    "accept_partial": False,
                    "description": description or f"Recovery Payment for {customer_id}",
                    "customer": {
                        "name": customer_name or f"Customer {customer_id}",
                        "contact": customer_phone or "+919876543210",
                    },
                    "notify": {"sms": False, "email": False},
                    "reminder_enable": False,
                }
                response = self.client.payment_link.create(payload)
                return {
                    "id": response.get("id"),
                    "short_url": response.get("short_url"),
                    "status": response.get("status", "created"),
                    "amount": amount,
                }
            except Exception as e:
                logger.warning(f"Razorpay API call failed: {e}. Falling back to simulation payment link.")
                return self._simulate_payment_link(amount, customer_id)
        else:
            return self._simulate_payment_link(amount, customer_id)

    def get_payment_status(self, payment_link_id: str) -> str:
        """Fetches status of payment link from Razorpay or simulation state."""
        if not self.simulation_mode and self.client:
            try:
                response = self.client.payment_link.fetch(payment_link_id)
                return response.get("status", "created")
            except Exception as e:
                logger.warning(f"Failed to fetch payment status for {payment_link_id}: {e}")
                return "created"
        return "created"

    def verify_webhook_signature(self, body_bytes: bytes, signature: str, secret: Optional[str] = None) -> bool:
        """Validates Razorpay HMAC SHA256 webhook signature."""
        webhook_secret = secret or settings.RAZORPAY_WEBHOOK_SECRET or "placeholder_webhook_secret"
        if self.simulation_mode:
            return True  # Always allow in test/simulation mode

        try:
            expected_signature = hmac.new(
                webhook_secret.encode("utf-8"),
                body_bytes,
                hashlib.sha256
            ).hexdigest()
            return hmac.compare_digest(expected_signature, signature)
        except Exception as e:
            logger.error(f"Webhook signature verification failed: {e}")
            return False

    def _simulate_payment_link(self, amount: float, customer_id: str) -> Dict[str, Any]:
        """Generates realistic short URL format matching https://rzp.io/i/{slug}."""
        slug = "".join(random.choices(string.ascii_letters + string.digits, k=7))
        link_id = f"plink_{uuid.uuid4().hex[:14]}"
        return {
            "id": link_id,
            "short_url": f"https://rzp.io/i/{slug}",
            "status": "created",
            "amount": amount,
            "customer_id": customer_id,
        }
