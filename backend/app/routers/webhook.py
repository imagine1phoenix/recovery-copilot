from typing import Dict, Any
from fastapi import APIRouter, Request, Header, HTTPException, status
from app.integrations.razorpay_client import RazorpayClient
from app.utils.logger import logger

router = APIRouter(prefix="/webhook", tags=["webhooks"])
razorpay_client = RazorpayClient()

# In-memory record of captured webhook events for demo verification
WEBHOOK_EVENT_LOG = []


@router.post("/razorpay")
async def handle_razorpay_webhook(
    request: Request,
    x_razorpay_signature: str = Header(default=""),
) -> Dict[str, Any]:
    """
    Receives and validates incoming Razorpay webhooks (e.g. payment_link.paid, payment.captured).
    """
    body_bytes = await request.body()

    # Validate webhook signature
    if not razorpay_client.verify_webhook_signature(body_bytes, x_razorpay_signature):
        logger.warning("Rejected webhook due to invalid signature.")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid Razorpay webhook signature",
        )

    try:
        payload = await request.json()
    except Exception:
        payload = {}

    event_name = payload.get("event", "payment.captured")
    payload_data = payload.get("payload", {})
    payment_link_id = (
        payload_data.get("payment_link", {}).get("entity", {}).get("id")
        or payload.get("payment_link_id")
        or payload_data.get("payment", {}).get("entity", {}).get("id")
        or "unknown_ref"
    )

    event_entry = {
        "event": event_name,
        "payment_link_id": payment_link_id,
        "payload": payload,
    }
    WEBHOOK_EVENT_LOG.append(event_entry)

    logger.info(f"Received valid Razorpay webhook event: '{event_name}' for ref: {payment_link_id}")

    return {
        "status": "processed",
        "event": event_name,
        "payment_link_id": payment_link_id,
        "total_webhooks_received": len(WEBHOOK_EVENT_LOG),
    }


@router.get("/razorpay/events")
def get_webhook_events():
    """Returns all received webhook events for audit and UI timeline demonstration."""
    return {
        "count": len(WEBHOOK_EVENT_LOG),
        "events": WEBHOOK_EVENT_LOG,
    }
