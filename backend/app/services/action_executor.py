from typing import Optional, Dict, Any
from app.models.transaction import Transaction
from app.models.decision import Decision
from app.integrations.razorpay_client import RazorpayClient
from app.integrations.communication_client import CommunicationClient
from app.utils.logger import logger


class ActionExecutor:
    """Executes bounded recovery decisions via Razorpay Test-Mode / Simulation API and Multi-Channel Dispatcher."""

    def __init__(
        self,
        razorpay_client: Optional[RazorpayClient] = None,
        comm_client: Optional[CommunicationClient] = None,
    ):
        self.razorpay_client = razorpay_client or RazorpayClient()
        self.comm_client = comm_client or CommunicationClient()

    async def execute(
        self,
        transaction: Transaction,
        decision: Decision,
        nudge_template: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Executes action and returns structured result:
        {
            "action": ActionType,
            "razorpay_action_ref": Optional[str],
            "payment_link_url": Optional[str],
            "whatsapp_deep_link": Optional[str],
            "voice_script": Optional[str],
            "nudge_message_sent": Optional[str],
            "executed": bool,
            "status": str
        }
        """
        if decision.action == "ESCALATE_TO_EXCEPTION":
            logger.info(f"ActionExecutor: Escalating {transaction.transaction_id} to exception queue.")
            return {
                "action": decision.action,
                "razorpay_action_ref": None,
                "payment_link_url": None,
                "whatsapp_deep_link": None,
                "voice_script": None,
                "nudge_message_sent": None,
                "executed": False,
                "status": "ESCALATED",
                "reason": decision.reasoning,
            }

        # For scheduled retries and nudges, generate payment link and inject URL
        if decision.action in ["SCHEDULED_RETRY_WITH_NUDGE", "NUDGE_ONLY"]:
            link_data = self.razorpay_client.create_payment_link(
                amount=transaction.amount,
                customer_id=transaction.customer_id,
                description=f"Recovery Payment for Order #{transaction.transaction_id}",
                customer_phone=transaction.customer_phone,
            )

            short_url = link_data.get("short_url", "https://rzp.io/i/recovery")
            link_id = link_data.get("id")

            # Render message with actual short URL
            rendered_msg = None
            if nudge_template:
                rendered_msg = (
                    nudge_template
                    .replace("{{payment_link}}", short_url)
                    .replace("{payment_link}", short_url)
                )

            # Generate real WhatsApp deep link and Hinglish Voice Call script
            whatsapp_link = None
            if rendered_msg and transaction.customer_phone:
                whatsapp_link = self.comm_client.generate_whatsapp_deep_link(
                    phone=transaction.customer_phone,
                    message=rendered_msg,
                )

            voice_script = self.comm_client.generate_hinglish_voice_script(
                transaction=transaction,
                decision=decision,
                payment_link_url=short_url,
            )

            logger.info(f"ActionExecutor: Created link {link_id} ({short_url}) for {transaction.transaction_id}")
            return {
                "action": decision.action,
                "razorpay_action_ref": link_id,
                "payment_link_url": short_url,
                "whatsapp_deep_link": whatsapp_link,
                "voice_script": voice_script,
                "nudge_message_sent": rendered_msg,
                "executed": True,
                "status": "SCHEDULED" if decision.scheduled_delay_seconds > 0 else "NUDGED",
                "scheduled_delay_seconds": decision.scheduled_delay_seconds,
            }

        # Immediate retry
        if decision.action == "IMMEDIATE_RETRY":
            link_data = self.razorpay_client.create_payment_link(
                amount=transaction.amount,
                customer_id=transaction.customer_id,
                description=f"Immediate Retry for {transaction.transaction_id}",
                customer_phone=transaction.customer_phone,
            )
            link_id = link_data.get("id")
            short_url = link_data.get("short_url")
            logger.info(f"ActionExecutor: Immediate retry triggered for {transaction.transaction_id}")
            return {
                "action": decision.action,
                "razorpay_action_ref": link_id,
                "payment_link_url": short_url,
                "nudge_message_sent": None,
                "executed": True,
                "status": "IMMEDIATE_RETRY_INITIATED",
            }

        return {
            "action": decision.action,
            "razorpay_action_ref": None,
            "payment_link_url": None,
            "nudge_message_sent": None,
            "executed": False,
            "status": "UNKNOWN_ACTION",
        }
