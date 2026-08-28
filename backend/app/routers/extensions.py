from typing import List, Dict, Any
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.services.ptp_tracker import PTPTrackerService, PTPClassificationResult
from app.services.b2b_chaser import B2BChaserService, B2BInvoice

router = APIRouter(tags=["Extensions & Broadened Directions"])
ptp_service = PTPTrackerService()
b2b_service = B2BChaserService()

# In-memory store for B2B invoices
B2B_INVOICES_STORE: List[B2BInvoice] = b2b_service.get_sample_b2b_invoices()


class PTPClassifyRequest(BaseModel):
    transaction_id: str
    customer_reply: str
    amount: float = 1499.0
    customer_id: str = "cust_101"


class B2BDunningRequest(BaseModel):
    invoice_id: str
    tone: str = "formal"


@router.post("/ptp/classify", response_model=PTPClassificationResult)
async def classify_customer_ptp_reply(payload: PTPClassifyRequest):
    """
    Direction 4: Promise-to-Pay (PTP) Tracker
    Analyzes customer inbound responses (Hinglish/Hindi/English), extracts intent and promised payment date,
    and pauses aggressive dunning sequences to prevent customer harassment.
    """
    result = await ptp_service.classify_reply(
        transaction_id=payload.transaction_id,
        customer_reply=payload.customer_reply,
        amount=payload.amount,
        customer_id=payload.customer_id,
    )
    return result


@router.get("/b2b/invoices", response_model=List[B2BInvoice])
async def get_b2b_invoices():
    """
    Direction 2: B2B Receivables & Corporate Invoice Chaser
    Fetches overdue corporate invoices categorized by ageing buckets with GST/TDS calculation metadata.
    """
    return B2B_INVOICES_STORE


@router.post("/b2b/dunning", response_model=Dict[str, Any])
async def generate_b2b_dunning_notice(payload: B2BDunningRequest):
    """
    Generates formal GST-compliant corporate dunning notice with TDS deductions and Razorpay Smart Collect link.
    """
    invoice = next((inv for inv in B2B_INVOICES_STORE if inv.invoice_id == payload.invoice_id), None)
    if not invoice:
        raise HTTPException(status_code=404, detail=f"Invoice {payload.invoice_id} not found.")

    dunning = b2b_service.generate_dunning_message(invoice, tone=payload.tone)
    invoice.status = "reminded"
    return {
        "invoice": invoice,
        "dunning_notice": dunning
    }


class KillSwitchToggleRequest(BaseModel):
    active: bool
    reason: str = "Manual toggle by operations lead"
    operator: str = "Operations Lead"


@router.get("/kill-switch/status", response_model=Dict[str, Any])
async def get_kill_switch_status():
    """
    Direction 7: Emergency Kill Switch & Fail-Safe Status
    Returns the real-time operational safety status of the autonomous agent pipeline.
    """
    from app.services.kill_switch import kill_switch_manager
    return kill_switch_manager.get_status()


@router.post("/kill-switch/toggle", response_model=Dict[str, Any])
async def toggle_kill_switch(payload: KillSwitchToggleRequest):
    """
    Direction 7: Emergency Kill Switch Trigger
    When activated, halts all autonomous AI actions and forces 100% of transactions to the Human Exception Queue.
    """
    from app.services.kill_switch import kill_switch_manager
    if payload.active:
        return kill_switch_manager.activate(reason=payload.reason, operator=payload.operator)
    else:
        return kill_switch_manager.deactivate(operator=payload.operator)

