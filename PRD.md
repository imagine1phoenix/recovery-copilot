# Product Requirements Document (PRD)
# Recovery Copilot: Autonomous AI Agent for Failed Payment Recovery

**Project Codename:** `recovery-copilot`  
**Target Event:** Razorpay Buildathon Track 03  
**Owner:** Prit Vijay Thacker  
**Target Completion:** September 5, 2026  
**Execution Mode:** Autonomous agent build with human review checkpoints  
**Status:** Approved Specification / Active Implementation  

---

## 1. Executive Summary & Problem Statement

### 1.1 The Problem
In the Indian digital payments ecosystem (UPI, cards, net banking, standing instructions/e-mandates), failed transactions and checkout drop-offs cause billions of INR in lost revenue annually.
- **Generic Retries Fail:** Naive automated retries trigger repeated hard declines, causing merchant bank penalties, customer friction, and low recovery rates (< 25%).
- **Opaque Gateway Errors:** Payment gateways return cryptic, unstructured, or vendor-specific error messages (e.g., `"BANK_ERROR_AUTH_TIMED_OUT"`, `"INSUFFICIENT_FUNDS_OR_LIMIT_REACHED"`, `"RISK_REJECT_DO_NOT_RETRY"`).
- **One-Size-Fits-None Nudges:** Customers who abandon checkouts or experience 3DS OTP timeouts require context-aware, culturally tuned communication (English, Hindi, Hinglish) with friction-free recovery links rather than repetitive SMS blasts.

### 1.2 The Solution: Recovery Copilot
**Recovery Copilot** is a specialized, full-stack autonomous AI agent designed for Indian digital merchants. It ingests failed/at-risk transaction streams, diagnoses the semantic root cause using an LLM (Claude Sonnet), determines optimal recovery strategy through a hybrid **LLM Judgment + Deterministic Guardrails** architecture, and executes recovery via the Razorpay Test-Mode API (generating short payment links and tracking webhooks).

Recovery Copilot continuously benchmarks its recovery yield against a naive baseline runner to prove real economic uplift.

---

## 2. Core Value Proposition & System Philosophy

### 2.1 The Hybrid Architectural Principle
```
┌─────────────────────────────────────────────────────────────┐
│                 UNSTRUCTURED PAYMENT EVENT                  │
└──────────────────────────────┬──────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────┐
│             LLM COGNITIVE LAYER (Claude Sonnet)             │
│  - Diagnoses unstructured error strings into Root Causes    │
│  - Crafts contextual, tone-adaptive Hinglish/Hindi nudges   │
│  - Suggests intelligent recovery strategy & schedule        │
└──────────────────────────────┬──────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────┐
│          DETERMINISTIC SAFETY LAYER (Guardrail Engine)       │
│  - HARD RULE: Hard declines (fraud, invalid card) NEVER retry│
│  - HARD RULE: Enforces absolute retry cap (max 3 attempts)  │
│  - HARD RULE: Cooldown windows (minimum 6 hours)            │
│  - Auto-escalates unresolvable exceptions to merchant queue │
└──────────────────────────────┬──────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────┐
│             EXECUTION & OBSERVABILITY LAYER                 │
│  - Razorpay Payment Link Generation (`rzp.io/*`)            │
│  - Live Reasoning Stream & SSE Feed to Frontend Dashboard   │
│  - Real-time Baseline vs. Agent Uplift Scoreboard           │
│  - Immutable, Granular Audit Trails for Every Decision       │
└─────────────────────────────────────────────────────────────┘
```

> **Non-Negotiable Axiom:**  
> The LLM handles **judgment, language nuance, and heuristic strategy**.  
> Deterministic rules handle **safety bounds, financial limits, and compliance guardrails**.

---

## 3. Product Scope & Boundary Conditions

### 3.1 In-Scope (V1 Minimum Lovable Product)
- **Synthetic Batch Generator:** Realistic dataset of 60 Indian merchant payment failure records across 4 archetypes (Soft declines, Hard declines, Abandoned checkouts, Subscription mandate failures).
- **LLM Diagnoser Service:** Structured classification of raw gateway messages into typed diagnoses with confidence scoring and chain-of-thought rationale.
- **Deterministic Guardrail Engine:** Hard decline firewall, 3-attempt retry limiter, cooldown period tracker.
- **Intelligent Decider & Action Executor:** Selects between `IMMEDIATE_RETRY`, `SCHEDULED_RETRY_WITH_NUDGE`, `NUDGE_ONLY`, and `ESCALATE_TO_EXCEPTION`.
- **Multilingual Nudge Generator:** Indian-context payment recovery messages in English, Hindi, and Hinglish under 160 characters with gentle, firm, and final tones.
- **Razorpay Integration:** Real Sandbox integration for payment links (`POST /v1/payment_links`) and simulated webhook ingestion (`/webhook/razorpay`), with zero-dependency fallback `SIMULATION_MODE=true`.
- **Probabilistic Outcome Simulator:** Seeded statistical engine modeling empirical recovery likelihoods based on strategy alignment.
- **Naive Baseline Benchmark:** Control algorithm that retries all failed transactions immediately 3 times with 0 intelligence, proving ≥ 10 pp agent uplift.
- **High-Aesthetic 3-Column Cockpit:** React + Vite + Tailwind dashboard with live batch feed, streaming reasoning console, baseline comparison metrics, exception management table, and transaction audit timeline modal.

### 3.2 Out-of-Scope (Strict Scope Locks)
- ❌ **No B2B receivables chasing** (consumer payment recovery only).
- ❌ **No real-time telephony / IVR audio pipes** (audio clip preview for demo is sufficient).
- ❌ **No multi-tenant architecture or SaaS authentication** (single merchant demo application).
- ❌ **No external relational/NoSQL databases** (pure JSON file persistence and in-memory cache).
- ❌ **No bespoke ML fraud scoring model** (rule-based hard decline exclusion handles fraud safety).

---

## 4. User Personas & User Journeys

### 4.1 Target Persona: Indian D2C Merchant Operations Lead
- **Name:** Rohit, Head of Merchant Operations at an Indian D2C Fashion & Subscription Brand.
- **Pain Points:** 18% of monthly checkouts fail; generic SMS blasts annoy customers; bank penalties for retrying fraud cards; lack of visibility into why payments fail.
- **Key Need:** Autonomous agent that recovers salvageable revenue while keeping fraud risk and customer fatigue at zero.

### 4.2 End-to-End User Journey
```mermaid
sequenceDiagram
    autonumber
    actor Merchant as Merchant Operator
    participant UI as Dashboard Frontend
    participant API as FastAPI Backend
    participant LLM as Claude Sonnet Diagnoser
    participant Guard as Guardrail Engine
    participant Decider as Decider & Nudge Generator
    participant RZP as Razorpay API
    participant Sim as Outcome Simulator

    Merchant->>UI: Clicks "Generate Batch" & "Run Agent"
    UI->>API: POST /api/batch/run
    API->>LLM: Parse raw gateway error message
    LLM-->>API: Returns Diagnosis (root cause, confidence, reasoning)
    API->>Guard: Validate Diagnosis & Retry Count against Guardrails
    alt Guardrail Violated (e.g. HARD_DECLINE_FRAUD or retry_count >= 3)
        Guard-->>API: Rejection {passed: False, reason: "Hard decline never retried"}
        API->>API: Action = ESCALATE_TO_EXCEPTION
    else Guardrail Passed
        Guard-->>API: Approved {passed: True}
        API->>Decider: Formulate Decision & Generate Hinglish Nudge
        Decider-->>API: Decision + Message + Schedule
        API->>RZP: Create Test Payment Link (rzp.io)
        RZP-->>API: payment_link_id + short_url
    end
    API->>Sim: Simulate recovery outcome based on strategy
    Sim-->>API: Outcome: RECOVERED | FAILED | ESCALATED
    API->>API: Persist AuditLog
    API-->>UI: Stream Live Event to Reasoning Console & Batch Feed
    UI->>UI: Update Metrics Panel (Agent vs. Naive Baseline)
```

---

## 5. Technical Architecture & Tech Stack

### 5.1 Technology Stack Matrix
| Component | Technology | Version / Specification | Rationale |
| :--- | :--- | :--- | :--- |
| **Backend Framework** | Python + FastAPI | Python 3.11+, FastAPI 0.110+ | High performance async endpoints, native Pydantic v2 support, SSE streaming |
| **LLM Reasoning** | Anthropic Claude | `claude-sonnet-4-20250514` / `anthropic` SDK | Best-in-class reasoning on ambiguous text and native structured JSON output |
| **Payments SDK** | Razorpay Python | `razorpay` official SDK | Direct test-mode link creation and webhook verification |
| **Frontend Framework** | React + Vite + TypeScript | React 18+, Vite 5+ | Fast bundle, type safety, modular component architecture |
| **UI & Styling** | TailwindCSS + Modern Design Tokens | TailwindCSS v3+ | Clean slate/emerald/amber/red aesthetic with dark mode and glassmorphism |
| **State Management** | React Context + Hooks | Native React | Zero bloat, no external state libraries needed |
| **Network Client** | Axios + Server-Sent Events (SSE) | Axios latest | Reliable HTTP and real-time streaming pipeline execution |
| **Storage & State** | In-memory + JSON file cache | `data/transactions.json` | Instant setup, deterministic demo reproducibility, zero DB dependencies |

### 5.2 Directory Structure
```
recovery-copilot/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py                     # FastAPI entry point & CORS
│   │   ├── config.py                   # Environment variable loader
│   │   ├── models/
│   │   │   ├── __init__.py
│   │   │   ├── transaction.py          # Transaction Pydantic model
│   │   │   ├── diagnosis.py            # Diagnosis Pydantic model
│   │   │   ├── decision.py             # Decision Pydantic model
│   │   │   └── audit_log.py            # AuditLog Pydantic model
│   │   ├── services/
│   │   │   ├── __init__.py
│   │   │   ├── detector.py             # DetectorService (urgency/risk assessment)
│   │   │   ├── diagnoser.py            # DiagnoserService (Claude prompt & parser)
│   │   │   ├── decider.py              # DeciderService (strategy matrix + LLM)
│   │   │   ├── guardrail.py            # GuardrailEngine (deterministic safety checks)
│   │   │   ├── action_executor.py      # ActionExecutor (link creation & scheduling)
│   │   │   ├── message_generator.py    # MessageGenerator (multilingual Hinglish nudges)
│   │   │   ├── outcome_simulator.py    # OutcomeSimulator (seeded probabilistic model)
│   │   │   ├── baseline_runner.py      # BaselineRunner (naive 3x control loop)
│   │   │   └── audit_logger.py         # Structured JSON audit persistence
│   │   ├── integrations/
│   │   │   ├── __init__.py
│   │   │   ├── claude_client.py        # Anthropic API wrapper with mock fallback
│   │   │   └── razorpay_client.py      # Razorpay SDK client with simulation mode
│   │   ├── routers/
│   │   │   ├── __init__.py
│   │   │   ├── batch.py                # Batch execution & streaming endpoints
│   │   │   ├── audit.py                # Audit trail querying
│   │   │   ├── exceptions.py           # Exception queue management
│   │   │   └── webhook.py              # Razorpay webhook listener
│   │   └── utils/
│   │       └── logger.py               # Structured console/file logging
│   ├── data/
│   │   ├── generate_dataset.py         # 60 synthetic Indian merchant transactions
│   │   └── transactions.json           # Cached batch dataset
│   ├── tests/
│   │   ├── test_diagnoser.py           # Diagnosis evaluation test suite
│   │   ├── test_guardrail.py           # Safety boundary test suite
│   │   └── test_pipeline.py            # End-to-end integration test suite
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── main.tsx
│   │   ├── App.tsx
│   │   ├── components/
│   │   │   ├── BatchFeed.tsx           # Left col: 60 txn cards with status & badges
│   │   │   ├── ReasoningConsole.tsx    # Center col: live streaming LLM thought bubble
│   │   │   ├── MetricsPanel.tsx        # Right col: Agent vs. Baseline uplift metrics
│   │   │   ├── ExceptionTable.tsx      # Bottom: escalated issues requiring human review
│   │   │   └── AuditTimeline.tsx       # Modal: chronological trace of single transaction
│   │   ├── api/
│   │   │   └── client.ts               # Axios client and event source helpers
│   │   └── types/
│   │       └── index.ts                # TypeScript mirrored schemas
│   ├── package.json
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   └── vite.config.ts
├── docs/
│   ├── DECISIONS.md                    # Architectural Decision Records (ADRs)
│   ├── ARCHITECTURE.md                 # Deep-dive system design document
│   └── DEMO_SCRIPT.md                  # Hackathon live demo walkthrough script
├── PRD.md                              # This specification
├── README.md                           # Quickstart & documentation
└── .gitignore
```

---

## 6. Exact Data Models & Schemas

### 6.1 `Transaction` (Input Record)
```python
from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field

class Transaction(BaseModel):
    transaction_id: str = Field(..., description="Unique transaction ID e.g. txn_001")
    amount: float = Field(..., description="Transaction amount in INR")
    currency: str = Field(default="INR")
    raw_gateway_message: str = Field(..., description="Unstructured error/status text from payment gateway")
    customer_id: str = Field(...)
    customer_phone: str = Field(..., description="E.164 phone number e.g. +919876543210")
    customer_language_pref: Literal["en", "hi", "hinglish"] = Field(...)
    timestamp: datetime = Field(...)
    channel: Literal["checkout", "subscription"] = Field(...)
    prior_response_pattern: Literal["responsive", "slow", "silent"] = Field(...)
    retry_count: int = Field(default=0, ge=0)
    status: Literal["failed", "abandoned", "pending"] = Field(...)
```

### 6.2 `Diagnosis` (LLM Cognitive Output)
```python
from typing import Literal
from pydantic import BaseModel, Field

class Diagnosis(BaseModel):
    transaction_id: str
    root_cause: Literal[
        "SOFT_DECLINE_INSUFFICIENT_FUNDS",
        "SOFT_DECLINE_3DS_TIMEOUT",
        "HARD_DECLINE_FRAUD",
        "HARD_DECLINE_INVALID_CARD",
        "CHECKOUT_ABANDONMENT",
        "SUBSCRIPTION_MANDATE_FAILURE",
        "UNKNOWN"
    ]
    is_recoverable: bool
    confidence_score: float = Field(..., ge=0.0, le=1.0)
    llm_reasoning: str = Field(..., description="One sentence concise explanation")
```

### 6.3 `Decision` (Action Strategy)
```python
from typing import Optional, Literal
from pydantic import BaseModel, Field

class Decision(BaseModel):
    transaction_id: str
    action: Literal[
        "IMMEDIATE_RETRY",
        "SCHEDULED_RETRY_WITH_NUDGE",
        "NUDGE_ONLY",
        "ESCALATE_TO_EXCEPTION"
    ]
    scheduled_delay_seconds: int = Field(default=0, ge=0)
    nudge_channel: Optional[Literal["whatsapp_sim", "sms_sim", "none"]] = None
    nudge_language: Optional[Literal["en", "hi", "hinglish"]] = None
    nudge_tone: Optional[Literal["gentle", "firm", "final"]] = None
    reasoning: str
    confidence: float = Field(..., ge=0.0, le=1.0)
```

### 6.4 `AuditLog` (Immutable Execution Record)
```python
from datetime import datetime
from typing import Optional, Literal, Dict, Any
from pydantic import BaseModel

class AuditLog(BaseModel):
    transaction_id: str
    timestamp: datetime
    raw_gateway_message: str
    diagnosis: Diagnosis
    guardrail_checks: Dict[str, Any]  # {retry_count, max_limit, is_hard_decline, cooldown_passed, passed, reason}
    decision: Decision
    razorpay_action_ref: Optional[str] = None  # e.g., payment_link_id (plink_xxx)
    payment_link_url: Optional[str] = None     # e.g., https://rzp.io/i/xxxxxx
    nudge_message_sent: Optional[str] = None
    outcome: Literal["RECOVERED", "FAILED", "PENDING", "ESCALATED"]
```

---

## 7. Service Contracts & Algorithmic Specifications

### 7.1 `DetectorService`
- **Purpose:** Ingests transaction and extracts financial risk metadata.
- **Contract:**
  ```python
  class DetectorService:
      def detect(self, transaction: Transaction) -> dict:
          """
          Returns:
          {
              "is_at_risk": bool,
              "risk_amount": float,
              "urgency": "HIGH" | "MEDIUM" | "LOW",
              "category": "HIGH_VALUE" | "STANDARD" | "MICRO"
          }
          """
  ```

### 7.2 `DiagnoserService`
- **Purpose:** Calls Claude Sonnet with structured JSON constraint to classify unstructured gateway error messages.
- **Prompt Specification:**
  ```text
  You are a payment failure diagnosis expert. Analyze this raw gateway error message and classify the root cause.

  Transaction Amount: ₹{amount}
  Channel: {channel}
  Raw Gateway Message: "{raw_gateway_message}"

  Respond ONLY with valid JSON matching this schema:
  {
    "root_cause": "<one of: SOFT_DECLINE_INSUFFICIENT_FUNDS, SOFT_DECLINE_3DS_TIMEOUT, HARD_DECLINE_FRAUD, HARD_DECLINE_INVALID_CARD, CHECKOUT_ABANDONMENT, SUBSCRIPTION_MANDATE_FAILURE, UNKNOWN>",
    "is_recoverable": <true|false>,
    "confidence_score": <0.0-1.0>,
    "llm_reasoning": "<one sentence explanation>"
  }
  ```

### 7.3 `GuardrailEngine`
- **Deterministic Constants:**
  - `MAX_RETRIES = 3`
  - `COOLDOWN_HOURS = 6`
- **Safety Invariants:**
  1. **Hard Decline Invariant:** If `diagnosis.root_cause` starts with `"HARD_DECLINE"`, `passed = False`, `reason = "Hard decline never retried"`.
  2. **Retry Cap Invariant:** If `transaction.retry_count >= MAX_RETRIES`, `passed = False`, `reason = "Retry cap exceeded"`.
  3. **Cooldown Invariant:** If previous retry happened within `COOLDOWN_HOURS`, `passed = False`, `reason = "Cooldown period active"`.
- **Output:**
  ```python
  {
      "passed": bool,
      "reason": str,
      "checks": {
          "retry_count_ok": bool,
          "not_hard_decline": bool,
          "cooldown_passed": bool
      }
  }
  ```

### 7.4 `DeciderService`
- **Logic:**
  1. If `guardrail_result["passed"] == False` ➔ immediately produce `Decision(action="ESCALATE_TO_EXCEPTION", reasoning=guardrail_result["reason"])`.
  2. Else ➔ Determine action based on root cause, prior response pattern, and amount tier:
     - `SOFT_DECLINE_INSUFFICIENT_FUNDS` ➔ `SCHEDULED_RETRY_WITH_NUDGE` (delay 6-12 hrs, timed for salary/evening hours).
     - `SOFT_DECLINE_3DS_TIMEOUT` ➔ `SCHEDULED_RETRY_WITH_NUDGE` or `IMMEDIATE_RETRY` based on customer responsiveness.
     - `CHECKOUT_ABANDONMENT` ➔ `NUDGE_ONLY` with discount/urgency reminder.
     - `SUBSCRIPTION_MANDATE_FAILURE` ➔ `SCHEDULED_RETRY_WITH_NUDGE`.

### 7.5 `MessageGenerator`
- **Tone Matrix:**
  - `gentle`: Attempt 1 / First abandonment ("Quick reminder: your order is waiting").
  - `firm`: Attempt 2 / Active mandate failure ("Please update payment method to avoid service disruption").
  - `final`: Attempt 3 ("Final notice before order cancellation").
- **Language Prompts:**
  - **Hinglish Prompt:**
    ```text
    Generate a {tone} payment reminder in Hinglish (Hindi written in Roman script mixed with English) for an Indian customer.

    Context:
    - Amount: ₹{amount}
    - Failure reason: {root_cause}
    - This is attempt #{retry_count} of 3

    Rules:
    - Under 160 characters
    - Polite, never harassing
    - Include payment link placeholder: {payment_link}
    - Culturally appropriate for Indian customers

    Respond with ONLY the message text, no explanations.
    ```

### 7.6 `RazorpayClient` & Webhooks
- **Methods:**
  - `create_payment_link(amount: float, customer_id: str, description: str, customer_phone: str) -> dict`: Returns `{"id": "plink_xxx", "short_url": "https://rzp.io/i/xxx", "status": "created"}`.
  - `get_payment_status(payment_link_id: str) -> str`.
- **Simulation Mode:** When `SIMULATION_MODE=true` or Razorpay API keys are missing/placeholder, generates deterministic mock `rzp.io/i/sim_...` links without network failure.

### 7.7 `OutcomeSimulator` (Probabilistic Model)
- **Empirical Recovery Probabilities:**
  ```python
  RECOVERY_PROBABILITIES = {
      ("SOFT_DECLINE_INSUFFICIENT_FUNDS", "SCHEDULED_RETRY_WITH_NUDGE"): 0.62,
      ("SOFT_DECLINE_INSUFFICIENT_FUNDS", "IMMEDIATE_RETRY"): 0.32,
      ("SOFT_DECLINE_3DS_TIMEOUT", "SCHEDULED_RETRY_WITH_NUDGE"): 0.58,
      ("SOFT_DECLINE_3DS_TIMEOUT", "IMMEDIATE_RETRY"): 0.35,
      ("CHECKOUT_ABANDONMENT", "NUDGE_ONLY"): 0.28,
      ("SUBSCRIPTION_MANDATE_FAILURE", "SCHEDULED_RETRY_WITH_NUDGE"): 0.55,
      # Any HARD_DECLINE_* -> 0.0 (Unrecoverable)
  }
  ```
- **Seeded Execution:** Uses `random.Random(seed=42)` for 100% deterministic test reproducibility.

### 7.8 `BaselineRunner` (Control Experiment)
- **Naive Control Logic:** For every transaction in the batch:
  - If `retry_count >= 3` ➔ Stop (Failed).
  - Else ➔ Blindly retry immediately up to 3 times without diagnosing or messaging.
  - If it's a hard decline ➔ 100% fail.
  - If soft decline ➔ Lower naive recovery rate (~32%).
- **Output:**
  ```json
  {
      "total_transactions": 60,
      "recovered_count": 14,
      "recovery_rate": 0.233,
      "amount_recovered": 42500.0,
      "total_at_risk_amount": 182000.0,
      "contact_attempts": 0,
      "hard_decline_retries_wasted": 12
  }
  ```

---

## 8. REST API & Streaming Specifications

| Method | Endpoint | Description | Request Payload | Response / Output |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/health` | Healthcheck | None | `{"status": "healthy", "service": "recovery-copilot", "timestamp": "..."}` |
| `POST` | `/api/batch/generate` | Generates 60 synthetic transactions | `{ "count": 60 }` (optional) | `{"status": "generated", "count": 60, "distribution": {...}}` |
| `GET` | `/api/batch/current` | Returns loaded transaction batch | None | `List[Transaction]` |
| `POST` | `/api/batch/run` | Executes Agent pipeline (SSE Stream) | `{ "simulate_delays": false }` | `text/event-stream` emitting diagnosis, decision, guardrail check, and outcome per txn |
| `POST` | `/api/batch/run-baseline` | Executes Naive Baseline | None | Baseline metrics summary JSON |
| `GET` | `/api/audit/{transaction_id}` | Fetches detailed audit log | None | `AuditLog` |
| `GET` | `/api/exceptions` | Fetches all escalated exceptions | None | `List[AuditLog]` filtered by `outcome == "ESCALATED"` |
| `GET` | `/api/metrics` | Returns side-by-side comparison metrics | None | `{ "agent": {...}, "baseline": {...}, "delta": {...} }` |
| `POST` | `/webhook/razorpay` | Receives Razorpay webhook events | Webhook payload | `{"status": "processed", "event": "payment.captured"}` |

---

## 9. Frontend Architecture & Visual Layout

### 9.1 Layout Specification (3-Column Cockpit)
```
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│  RECOVERY COPILOT  ● Live Test-Mode   [⚡ Run Agent]  [🔄 Run Baseline]  [🎲 New Batch]  [Reset] │
├──────────────────────────┬───────────────────────────────┬───────────────────────────────┤
│   BATCH FEED (30%)       │   REASONING CONSOLE (40%)     │   METRICS & UPLIFT (30%)      │
│                          │                               │                               │
│  🔍 Filter: All | Soft | │  ● Live Agent Thought Stream  │  RECOVERY RATE                │
│             Hard | Aband │                               │  Agent: 58.3%   Base: 23.3%   │
│                          │  [txn_004] Insufficient Funds │  ▲ +35.0% Net Uplift          │
│  [txn_001] ₹2,499  [REC] │  "Customer is salaried; bank  │                               │
│  [txn_002] ₹12,000 [ESC] │  indicates balance issue.     │  RECOVERED REVENUE            │
│  [txn_003] ₹499   [REC]  │  Triggering scheduled nudge   │  ₹1,06,200 / ₹1,82,000        │
│  [txn_004] ₹1,850 [PROC] │  with 6hr delay in Hinglish." │                               │
│                          │                               │  GUARDRAIL HEALTH             │
│  (Click opens Timeline)  │  Generated Nudge:             │  0 Violations | 12 Blocked    │
│                          │  "Payment fail ho gaya ₹1850. │                               │
│                          │  Complete karein: rzp.io/xxx" │  EFFICIENCY SCORE: 98.4%      │
├──────────────────────────┴───────────────────────────────┴───────────────────────────────┤
│  ESCALATED EXCEPTIONS TABLE (Full Width Expandable)                                      │
│  ID | Amount | Gateway Error | Guardrail Violation / Escalate Reason | Action Required   │
└──────────────────────────────────────────────────────────────────────────────────────────┘
```

### 9.2 Design System & Palette Tokens
- **Background:** `#0F172A` (Slate 900) Dark Mode Dashboard / `#F8FAFC` (Slate 50) Card Accents
- **Primary Text:** `#F8FAFC` (White/Slate 50) & `#94A3B8` (Slate 400 Muted)
- **Accent / Interactive:** `#3B82F6` (Electric Blue 500) & `#6366F1` (Indigo 500)
- **Success / Recovered:** `#10B981` (Emerald 500)
- **Warning / Scheduled:** `#F59E0B` (Amber 500)
- **Error / Hard Decline:** `#EF4444` (Red 500)
- **Typography:** `Inter`, `Roboto`, `system-ui`

---

## 10. Synthetic Dataset Specification

### 10.1 Batch Breakdown (60 Records)
| Category | Share | Count | Example Raw Gateway Messages |
| :--- | :--- | :--- | :--- |
| **Soft Decline - Insufficient Funds** | ~25% | 15 | `"decline_code: 51: Insufficient funds in customer account"`, `"BANK_ERR_51: Available balance low"` |
| **Soft Decline - 3DS Timeout / Network** | ~15% | 9 | `"3DS authentication timed out after 180 seconds"`, `"OTP_VERIFY_EXPIRED: Customer did not submit OTP"` |
| **Hard Decline - Fraud / Stolen Card** | ~10% | 6 | `"CARD_STOLEN: Do not honor, card marked lost/stolen"`, `"FRAUD_RISK_BLOCK: Transaction flagged by issuer"` |
| **Hard Decline - Invalid Card / Expired** | ~10% | 6 | `"INVALID_CARD_NUMBER: Luhn check failed"`, `"EXPIRED_CARD: Card validity date elapsed"` |
| **Checkout Abandonment** | ~25% | 15 | `"SESSION_IDLE_TIMEOUT: User abandoned checkout at payment selection"`, `"DROPPED_BEFORE_UPI_INTENT"` |
| **Subscription Mandate Failure** | ~15% | 9 | `"E_MANDATE_DEBIT_FAILED: SI debit limit exceeded"`, `"NACH_REJECT: Mandate registration inactive"` |

---

## 11. Implementation Roadmap & Acceptance Gates

### Phase 1: Foundation (Day 1)
- [ ] Directory structure initialized according to spec.
- [ ] Backend FastAPI environment configured (`requirements.txt`, `main.py`, `.env.example`).
- [ ] Frontend React + Vite + Tailwind scaffolding boots at `http://localhost:5173`.
- [ ] `data/generate_dataset.py` generates `transactions.json` with 60 records meeting category distribution.
- **Acceptance Gate:** `GET /health` returns 200; frontend dev server runs; 60 records valid against `Transaction` Pydantic schema.

### Phase 2: Diagnosis Pipeline (Day 2)
- [ ] Pydantic models implemented (`Transaction`, `Diagnosis`, `Decision`, `AuditLog`).
- [ ] `ClaudeClient` and `DiagnoserService` built with fallback mock for offline/CI testing.
- [ ] Prompt template strictly matches spec.
- **Acceptance Gate:** `pytest tests/test_diagnoser.py` passes on 5 sample messy strings with confidence ≥ 0.7.

### Phase 3: Decision + Guardrails (Day 3)
- [ ] `GuardrailEngine` enforces hard decline block, retry cap (3), and cooldown rules.
- [ ] `DeciderService` outputs action, timing, and channels.
- [ ] `MessageGenerator` outputs Hinglish/Hindi/English reminders < 160 characters.
- **Acceptance Gate:** `pytest tests/test_guardrail.py` passes. Zero hard declines retried. All Hinglish messages < 160 chars.

### Phase 4: Razorpay Integration (Day 4)
- [ ] `RazorpayClient` implemented with `create_payment_link` and `get_payment_status`.
- [ ] Webhook endpoint `/webhook/razorpay` captures events.
- [ ] `SIMULATION_MODE=true` toggle provides deterministic offline sandbox behavior.
- **Acceptance Gate:** `POST /api/batch/run` returns real or simulated `rzp.io` short URLs.

### Phase 5: Baseline + Audit + Exceptions (Day 5)
- [ ] `BaselineRunner` implements naive 3x retry benchmark.
- [ ] `AuditLogger` generates persistent audit records.
- [ ] `/api/exceptions` and `/api/metrics` calculate recovery uplift delta.
- **Acceptance Gate:** Baseline recovery rate is ≥ 10 pp lower than Agent recovery rate. Complete audit trail stored for all 60 txns.

### Phase 6: Dashboard UI (Day 6)
- [ ] 3-column dashboard (`BatchFeed`, `ReasoningConsole`, `MetricsPanel`).
- [ ] Live execution streaming via SSE / chunked API.
- [ ] Expandable `ExceptionTable` and modal `AuditTimeline`.
- **Acceptance Gate:** Operator can trigger runs, view live reasoning, drill into audit logs, and observe metrics delta in browser.

### Phase 7: Polish, Demo & Documentation (Day 7)
- [ ] 3 Hinglish tone variations (gentle, firm, final) demonstrated in UI.
- [ ] `docs/DECISIONS.md`, `docs/ARCHITECTURE.md`, `docs/DEMO_SCRIPT.md`, and `README.md` complete.
- [ ] Backup recording script prepared.
- **Acceptance Gate:** 5-minute zero-crash demo flow ready for Razorpay Buildathon Track 03 submission.

---

## 12. Architectural Decisions & Guardrails Reference

All architectural decisions must be recorded in `docs/DECISIONS.md` following the ADR format:
1. **ADR-001: Hybrid LLM + Deterministic Guardrails Pattern** (LLM for interpretation; code for financial safety).
2. **ADR-002: Zero-Database JSON Persistence Architecture** (Zero-infrastructure dependency for lightweight, instant deployment).
3. **ADR-003: Dual-Mode Razorpay Client** (Seamless toggle between Live Sandbox and Zero-Cost Simulation).
4. **ADR-004: Multilingual Hinglish Localization** (Roman-script Hindi + English for authentic Indian payment recovery conversion).

---
*Recovery Copilot PRD v1.0 — Razorpay Buildathon Track 03*
