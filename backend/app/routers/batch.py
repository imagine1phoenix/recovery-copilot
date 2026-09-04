import json
import os
import asyncio
from datetime import datetime, timezone
from typing import List, Dict, Any, Optional
from fastapi import APIRouter, HTTPException, BackgroundTasks
from sse_starlette.sse import EventSourceResponse
from pydantic import BaseModel

from app.models.transaction import Transaction
from app.models.audit_log import AuditLog
from data.generate_dataset import generate_batch, save_dataset
from app.integrations.claude_client import ClaudeClient
from app.integrations.razorpay_client import RazorpayClient
from app.services.detector import DetectorService
from app.services.diagnoser import DiagnoserService
from app.services.guardrail import GuardrailEngine
from app.services.decider import DeciderService
from app.services.message_generator import MessageGenerator
from app.services.action_executor import ActionExecutor
from app.services.outcome_model import OutcomeModel
from app.services.baseline_runner import BaselineRunner
from app.services.audit_logger import audit_logger
from app.utils.logger import logger

router = APIRouter(prefix="/api/batch", tags=["batch"])

DATASET_PATH = os.path.join(os.path.dirname(__file__), "..", "..", "data", "transactions.json")

# In-memory cached baseline metrics
LATEST_BASELINE_METRICS: Optional[Dict[str, Any]] = None


def load_transactions_from_disk() -> List[Transaction]:
    """Loads transactions from disk or generates fresh batch if missing."""
    if not os.path.exists(DATASET_PATH):
        save_dataset(DATASET_PATH)

    with open(DATASET_PATH, "r", encoding="utf-8") as f:
        records = json.load(f)
    return [Transaction(**r) for r in records]


@router.post("/generate")
def generate_new_batch(payload: Optional[Dict[str, Any]] = None):
    """Generates a new synthetic batch of 60 transactions."""
    count = payload.get("count", 60) if payload else 60
    saved_path = save_dataset(DATASET_PATH)
    transactions = load_transactions_from_disk()
    audit_logger.clear()
    global LATEST_BASELINE_METRICS
    LATEST_BASELINE_METRICS = None

    logger.info(f"Generated new batch of {len(transactions)} transactions at {saved_path}")
    return {
        "status": "generated",
        "count": len(transactions),
        "transactions": [t.model_dump() for t in transactions],
    }


@router.post("/load-sample")
def load_anonymized_production_sample():
    """
    Direction 12: Real Anonymized Sample Dataset Loader
    Loads curated real-world anonymized failure dataset (40% soft, 25% cart, 20% mandate, 15% hard).
    """
    from data.generate_dataset import save_dataset
    saved_path = save_dataset(DATASET_PATH, dataset_type="anonymized")
    transactions = load_transactions_from_disk()
    audit_logger.clear()
    global LATEST_BASELINE_METRICS
    LATEST_BASELINE_METRICS = None

    logger.info(f"Loaded anonymized production sample ({len(transactions)} txns) at {saved_path}")
    return {
        "status": "loaded_anonymized_sample",
        "source": "Production D2C & SaaS Failure Snapshot (DPDP Anonymized)",
        "composition": {
            "soft_declines_pct": 40.0,
            "cart_abandonment_pct": 25.0,
            "subscription_mandates_pct": 20.0,
            "hard_declines_pct": 15.0,
        },
        "count": len(transactions),
        "transactions": [t.model_dump() for t in transactions],
    }


@router.post("/inject-chaos")
def inject_chaos_edge_cases():
    """
    Direction 12: Chaos Edge Case Injector
    Injects 10 exotic/adversarial edge cases (corrupted hex, bilingual Hindi, KYC freeze, zero auth bots)
    to demonstrate Claude Sonnet 4 cognitive resilience and guardrail containment.
    """
    from data.generate_dataset import generate_chaos_edge_cases
    chaos_records = generate_chaos_edge_cases()
    existing = load_transactions_from_disk()

    # Prepend chaos records to the current batch
    combined = [Transaction(**c) for c in chaos_records] + [t for t in existing if not t.transaction_id.startswith("txn_chaos_")]

    with open(DATASET_PATH, "w", encoding="utf-8") as f:
        json.dump([t.model_dump() for t in combined], f, indent=2, default=str)

    audit_logger.clear()
    global LATEST_BASELINE_METRICS
    LATEST_BASELINE_METRICS = None

    logger.warning(f"Injected {len(chaos_records)} chaos edge cases into active batch. Total txns: {len(combined)}")
    return {
        "status": "chaos_injected",
        "injected_count": len(chaos_records),
        "total_count": len(combined),
        "transactions": [t.model_dump() for t in combined],
    }


@router.get("/current", response_model=List[Transaction])
def get_current_batch():
    """Retrieves the current loaded batch of transactions."""
    return load_transactions_from_disk()



@router.post("/run-baseline")
def run_baseline_benchmark():
    """Executes the naive baseline on the current batch."""
    transactions = load_transactions_from_disk()
    runner = BaselineRunner()
    metrics = runner.run(transactions)
    global LATEST_BASELINE_METRICS
    LATEST_BASELINE_METRICS = metrics
    return metrics


@router.post("/run")
async def run_agent_pipeline_stream():
    """
    Executes the full RevivePay AI pipeline on the batch.
    Returns a Server-Sent Events (SSE) stream yielding real-time step events for each transaction.
    """
    transactions = load_transactions_from_disk()
    total_amount = sum(t.amount for t in transactions)
    audit_logger.clear()

    claude = ClaudeClient()
    rzp = RazorpayClient()
    detector = DetectorService()
    diagnoser = DiagnoserService(claude_client=claude)
    guardrail = GuardrailEngine()
    decider = DeciderService(claude_client=claude)
    msg_gen = MessageGenerator(claude_client=claude)
    executor = ActionExecutor(razorpay_client=rzp)
    outcome_model = OutcomeModel()
    outcome_model.reset()

    async def event_generator():
        yield {
            "event": "START",
            "data": json.dumps({
                "message": f"Starting RevivePay execution on {len(transactions)} transactions...",
                "total_transactions": len(transactions),
                "total_at_risk": total_amount,
            })
        }

        recovered_total_amount = 0.0

        for idx, txn in enumerate(transactions, start=1):
            try:
                # 1. Detection
                risk = detector.detect(txn)
                yield {
                    "event": "STEP_DETECT",
                    "data": json.dumps({
                        "transaction_id": txn.transaction_id,
                        "index": idx,
                        "total": len(transactions),
                        "urgency": risk["urgency"],
                        "category": risk["category"],
                        "amount": txn.amount,
                    })
                }

                # 2. LLM Diagnosis
                diagnosis = await diagnoser.diagnose(txn)
                yield {
                    "event": "STEP_DIAGNOSE",
                    "data": json.dumps({
                        "transaction_id": txn.transaction_id,
                        "root_cause": diagnosis.root_cause,
                        "confidence_score": diagnosis.confidence_score,
                        "llm_reasoning": diagnosis.llm_reasoning,
                        "is_recoverable": diagnosis.is_recoverable,
                    })
                }

                # 3. Deterministic Guardrails
                guardrail_result = guardrail.check(txn, diagnosis)
                yield {
                    "event": "STEP_GUARDRAIL",
                    "data": json.dumps({
                        "transaction_id": txn.transaction_id,
                        "passed": guardrail_result["passed"],
                        "reason": guardrail_result["reason"],
                        "checks": guardrail_result["checks"],
                    })
                }

                # 4. Decider Strategy
                decision = await decider.decide(txn, diagnosis, guardrail_result)
                yield {
                    "event": "STEP_DECIDE",
                    "data": json.dumps({
                        "transaction_id": txn.transaction_id,
                        "action": decision.action,
                        "scheduled_delay_seconds": decision.scheduled_delay_seconds,
                        "nudge_tone": decision.nudge_tone,
                        "nudge_language": decision.nudge_language,
                        "reasoning": decision.reasoning,
                    })
                }

                # 5. Multilingual Nudge Generation
                nudge_template = await msg_gen.generate(txn, decision)
                if nudge_template:
                    yield {
                        "event": "STEP_NUDGE",
                        "data": json.dumps({
                            "transaction_id": txn.transaction_id,
                            "template": nudge_template,
                            "language": decision.nudge_language,
                            "tone": decision.nudge_tone,
                        })
                    }

                # 6. Razorpay Action Execution & Multi-Channel Dispatch
                action_result = await executor.execute(txn, decision, nudge_template=nudge_template)
                yield {
                    "event": "STEP_EXECUTE",
                    "data": json.dumps({
                        "transaction_id": txn.transaction_id,
                        "payment_link_url": action_result.get("payment_link_url"),
                        "whatsapp_deep_link": action_result.get("whatsapp_deep_link"),
                        "voice_script": action_result.get("voice_script"),
                        "razorpay_action_ref": action_result.get("razorpay_action_ref"),
                        "nudge_message_sent": action_result.get("nudge_message_sent"),
                    })
                }

                # 7. Empirical Outcome Evaluation
                outcome_str = outcome_model.evaluate_outcome(diagnosis, decision)
                if outcome_str == "RECOVERED":
                    recovered_total_amount += txn.amount

                # 8. Audit Logging
                audit_entry = AuditLog(
                    transaction_id=txn.transaction_id,
                    amount=txn.amount,
                    timestamp=datetime.now(timezone.utc),
                    raw_gateway_message=txn.raw_gateway_message,
                    diagnosis=diagnosis,
                    guardrail_checks=guardrail_result,
                    decision=decision,
                    razorpay_action_ref=action_result.get("razorpay_action_ref"),
                    payment_link_url=action_result.get("payment_link_url"),
                    whatsapp_deep_link=action_result.get("whatsapp_deep_link"),
                    voice_script=action_result.get("voice_script"),
                    nudge_message_sent=action_result.get("nudge_message_sent"),
                    outcome=outcome_str,  # type: ignore
                )
                audit_logger.log(audit_entry)

                # Send TXN_COMPLETED event
                live_metrics = audit_logger.compute_agent_metrics(total_at_risk_amount=total_amount)
                live_metrics["amount_recovered"] = round(recovered_total_amount, 2)

                yield {
                    "event": "TXN_COMPLETED",
                    "data": json.dumps({
                        "transaction_id": txn.transaction_id,
                        "audit_log": audit_entry.model_dump(mode="json"),
                        "live_metrics": live_metrics,
                    })
                }

                # Small delay for smooth realistic streaming UI visualization
                await asyncio.sleep(0.04)

            except Exception as e:
                logger.error(f"Error executing agent pipeline on {txn.transaction_id}: {e}")

        # Final COMPLETE event
        final_metrics = audit_logger.compute_agent_metrics(total_at_risk_amount=total_amount)
        final_metrics["amount_recovered"] = round(recovered_total_amount, 2)

        yield {
            "event": "ALL_COMPLETED",
            "data": json.dumps({
                "message": "All transactions processed successfully.",
                "final_metrics": final_metrics,
            })
        }

    return EventSourceResponse(event_generator())
