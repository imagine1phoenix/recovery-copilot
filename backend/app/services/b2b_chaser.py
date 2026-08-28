from datetime import datetime, timezone, timedelta
from typing import List, Dict, Any, Optional, Literal
from pydantic import BaseModel, Field


class B2BInvoice(BaseModel):
    invoice_id: str = Field(..., description="e.g. INV-2026-0842")
    company_name: str = Field(..., description="e.g. Apex Tech Labs Pvt Ltd")
    gstin: str = Field(..., description="GSTIN e.g. 29ABCDE1234F1Z5")
    contact_person: str = Field(..., description="Accounts Manager Name")
    contact_phone: str = Field(..., description="Phone number")
    contact_email: str = Field(..., description="Finance email")
    amount: float = Field(..., description="Total invoice amount in INR (incl. GST)")
    base_amount: float = Field(..., description="Base amount before GST")
    gst_amount: float = Field(..., description="18% GST amount")
    tds_rate_pct: float = Field(default=2.0, description="TDS rate (Section 194C/194J)")
    days_overdue: int = Field(..., description="Number of days past payment terms")
    payment_terms: Literal["Net-15", "Net-30", "Net-45", "Net-60"] = "Net-30"
    ageing_bucket: Literal["1-15 Days", "16-30 Days", "31-60 Days", "60+ Days"] = "1-15 Days"
    status: Literal["overdue", "reminded", "ptp_promised", "paid", "disputed"] = "overdue"
    payment_link_url: Optional[str] = None
    last_reminder_sent_at: Optional[datetime] = None


class B2BChaserService:
    """Manages B2B receivables, corporate dunning workflows, GST/TDS reconciliation, and automated invoicing."""

    def generate_dunning_message(self, invoice: B2BInvoice, tone: str = "formal") -> Dict[str, str]:
        """Generates formal corporate B2B dunning message with GST/TDS breakdown and payment link."""
        short_link = invoice.payment_link_url or f"https://rzp.io/i/{invoice.invoice_id.lower().replace('-', '_')}"
        tds_amount = round((invoice.base_amount * invoice.tds_rate_pct) / 100, 2)
        net_payable = round(invoice.amount - tds_amount, 2)

        if invoice.days_overdue > 30:
            subject = f"[URGENT - Final Notice] Overdue Invoice {invoice.invoice_id} ({invoice.days_overdue} Days Overdue) — {invoice.company_name}"
            body = (
                f"Dear {invoice.contact_person},\n\n"
                f"This is a formal escalation regarding Invoice {invoice.invoice_id} for ₹{invoice.amount:,.2f} "
                f"(Base: ₹{invoice.base_amount:,.2f} + 18% GST: ₹{invoice.gst_amount:,.2f}), which is now "
                f"{invoice.days_overdue} days past our agreed {invoice.payment_terms} terms.\n\n"
                f"• Net Payable (after {invoice.tds_rate_pct}% TDS): ₹{net_payable:,.2f}\n"
                f"• GSTIN on File: {invoice.gstin}\n\n"
                f"To prevent suspension of enterprise API services, please remit payment via our Razorpay Smart Collect link:\n"
                f"{short_link}\n\n"
                f"Regards,\nFinance & Collections Desk"
            )
            whatsapp_nudge = (
                f"URGENT: Invoice {invoice.invoice_id} for {invoice.company_name} is {invoice.days_overdue}d overdue (₹{invoice.amount:,.0f}). "
                f"Please clear via Razorpay: {short_link} to avoid service disruption."
            )
        elif invoice.days_overdue > 15:
            subject = f"Payment Reminder: Invoice {invoice.invoice_id} overdue by {invoice.days_overdue} days — {invoice.company_name}"
            body = (
                f"Dear {invoice.contact_person},\n\n"
                f"We hope this email finds you well. Our records indicate that Invoice {invoice.invoice_id} "
                f"for ₹{invoice.amount:,.2f} is currently overdue by {invoice.days_overdue} days.\n\n"
                f"• TDS Applicable ({invoice.tds_rate_pct}%): ₹{tds_amount:,.2f}\n"
                f"• Net Settlement Amount: ₹{net_payable:,.2f}\n\n"
                f"You can settle this invoice directly via Razorpay Corporate Portal:\n"
                f"{short_link}\n\n"
                f"If payment has already been processed, please reply with the bank UTR reference.\n\n"
                f"Best regards,\nAccounts Receivable Team"
            )
            whatsapp_nudge = (
                f"Hi {invoice.contact_person}, reminder for Invoice {invoice.invoice_id} (₹{invoice.amount:,.0f}) from {invoice.company_name}. "
                f"Pay securely via Razorpay: {short_link}"
            )
        else:
            subject = f"Gentle Reminder: Invoice {invoice.invoice_id} ({invoice.days_overdue} days past due) — {invoice.company_name}"
            body = (
                f"Dear {invoice.contact_person},\n\n"
                f"This is a gentle reminder regarding Invoice {invoice.invoice_id} for ₹{invoice.amount:,.2f} "
                f"dated for {invoice.company_name}.\n\n"
                f"Kindly arrange for payment processing via your AP portal or directly through Razorpay:\n"
                f"{short_link}\n\n"
                f"Thank you for your partnership.\n\n"
                f"Warm regards,\nFinance Team"
            )
            whatsapp_nudge = (
                f"Hi {invoice.contact_person}! Gentle reminder for Invoice {invoice.invoice_id} (₹{invoice.amount:,.0f}). "
                f"Pay via Razorpay: {short_link}"
            )

        return {
            "subject": subject,
            "email_body": body,
            "whatsapp_nudge": whatsapp_nudge,
            "short_link": short_link,
            "tds_amount": f"₹{tds_amount:,.2f}",
            "net_payable": f"₹{net_payable:,.2f}",
        }

    def get_sample_b2b_invoices(self) -> List[B2BInvoice]:
        """Returns realistic sample batch of Indian B2B enterprise invoices."""
        invoices = [
            B2BInvoice(
                invoice_id="INV-2026-0842",
                company_name="Apex Tech Labs Pvt Ltd",
                gstin="29ABCDE1234F1Z5",
                contact_person="Rohan Mehta",
                contact_phone="+919876543210",
                contact_email="ap.finance@apextech.in",
                amount=145000.0,
                base_amount=122881.36,
                gst_amount=22118.64,
                tds_rate_pct=2.0,
                days_overdue=18,
                payment_terms="Net-30",
                ageing_bucket="16-30 Days",
                status="overdue",
                payment_link_url="https://rzp.io/i/inv_apex_0842",
            ),
            B2BInvoice(
                invoice_id="INV-2026-0791",
                company_name="Zenith Logistics & Supply Chain",
                gstin="27XYZAB5678C1Z2",
                contact_person="Vikram Singhania",
                contact_phone="+919812345678",
                contact_email="accounts@zenithlogistics.com",
                amount=385000.0,
                base_amount=326271.19,
                gst_amount=58728.81,
                tds_rate_pct=2.0,
                days_overdue=34,
                payment_terms="Net-30",
                ageing_bucket="31-60 Days",
                status="overdue",
                payment_link_url="https://rzp.io/i/inv_zenith_0791",
            ),
            B2BInvoice(
                invoice_id="INV-2026-0915",
                company_name="Bharat Retail Networks LLP",
                gstin="07AABCB9999M1Z8",
                contact_person="Priya Sharma",
                contact_phone="+919711223344",
                contact_email="finance@bharatretail.co.in",
                amount=89500.0,
                base_amount=75847.46,
                gst_amount=13652.54,
                tds_rate_pct=2.0,
                days_overdue=7,
                payment_terms="Net-15",
                ageing_bucket="1-15 Days",
                status="overdue",
                payment_link_url="https://rzp.io/i/inv_bharat_0915",
            ),
            B2BInvoice(
                invoice_id="INV-2026-0680",
                company_name="CloudMatrix Software Solutions",
                gstin="33KLMNO4321P1Z9",
                contact_person="Ananya Iyer",
                contact_phone="+919944556677",
                contact_email="payables@cloudmatrix.io",
                amount=520000.0,
                base_amount=440677.97,
                gst_amount=79322.03,
                tds_rate_pct=10.0,  # 194J Technical services
                days_overdue=42,
                payment_terms="Net-45",
                ageing_bucket="31-60 Days",
                status="overdue",
                payment_link_url="https://rzp.io/i/inv_cloudmatrix_0680",
            ),
            B2BInvoice(
                invoice_id="INV-2026-0933",
                company_name="Kaveri Agritech Enterprise",
                gstin="36PQRSB8765Q1Z3",
                contact_person="Suresh Reddy",
                contact_phone="+919848012345",
                contact_email="accounts@kaveriagri.in",
                amount=215000.0,
                base_amount=182203.39,
                gst_amount=32796.61,
                tds_rate_pct=2.0,
                days_overdue=12,
                payment_terms="Net-30",
                ageing_bucket="1-15 Days",
                status="overdue",
                payment_link_url="https://rzp.io/i/inv_kaveri_0933",
            ),
        ]
        return invoices
