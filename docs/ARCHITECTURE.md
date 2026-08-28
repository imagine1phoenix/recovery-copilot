# Architecture & Technical Design: Recovery Copilot

> **Razorpay Buildathon — Track 03: Autonomous AI Agents**  
> **Project Codename:** `recovery-copilot`  
> **Author:** Prit Vijay Thacker

---

## 1. System Overview

**Recovery Copilot** is a full-stack, autonomous payment recovery agent designed specifically for the nuances of the Indian payment ecosystem (UPI intent failures, 3DS OTP dropoffs, card networks, debit mandates, and checkout abandonment).

The system bifurcates intelligence into two distinct, un-bypassable layers:
1. **Cognitive Judgment Layer (LLM):** Powered by Anthropic Claude 3.5 Sonnet / Claude Sonnet 4. Diagnoses messy, unstructured bank error codes, determines recovery actions with optimal timing delays, and synthesizes localized, tone-matched Hinglish/Hindi/English nudges under 160 characters.
2. **Deterministic Safety Layer (Python Code):** 100% hardcoded, rule-based guardrail firewall. Prevents retry storms, enforces the 3-attempt ceiling, blocks all hard declines (fraud, stolen cards, invalid credentials) before any gateway call is made, and enforces mandatory cooldown intervals.

```
                                    +-----------------------------------------+
                                    |     Raw Failed Payment Stream / Batch   |
                                    +--------------------+--------------------+
                                                         |
                                                         v
                                    +-----------------------------------------+
                                    |         DetectorService (Ingest)        |
                                    | - Urgency & Risk Exposure Calculation   |
                                    | - Channel & Context Normalization       |
                                    +--------------------+--------------------+
                                                         |
                                                         v
                                    +-----------------------------------------+
                                    |       DiagnoserService (Claude LLM)     |
                                    | - Cognitive Root Cause Diagnosis        |
                                    | - Confidence Scoring & Classification   |
                                    +--------------------+--------------------+
                                                         |
                                                         v
                                    +-----------------------------------------+
                                    |       GuardrailEngine (Deterministic)   |
                                    |  [Rule 1] Hard Decline Firewall         |
                                    |  [Rule 2] Max Retry Limit (Cap <= 3)    |
                                    |  [Rule 3] Minimum 6-Hour Cooldown       |
                                    +---------+---------------------+---------+
                                              |                     |
                                    (Passed)  |                     | (Blocked)
                                              v                     v
                         +-----------------------------+   +-----------------------------+
                         | DeciderService (Action/Time)|   |   Escalate to Human Queue   |
                         | MessageGenerator (Hinglish) |   | (Flag Card / Request Alt)   |
                         +--------------+--------------+   +--------------+--------------+
                                        |                                 |
                                        v                                 v
                         +-----------------------------+   +-----------------------------+
                         | Razorpay Action Executor    |   | AuditLogger & Exceptions    |
                         | - Payment Links (rzp.io)    |   | - Immutable JSON Lineage    |
                         | - Simulated WhatsApp Nudge  |   | - Live Dashboard Telemetry  |
                         +-----------------------------+   +-----------------------------+
```

---

## 2. Core Service Contracts

### 2.1 Detector Service (`app.services.detector.py`)
- Analyzes incoming failure payloads and evaluates risk exposure based on transaction amount, payment channel, and customer retry history.
- Categorizes urgency: `HIGH` ($\ge ₹5,000$ or subscription), `MEDIUM` ($₹1,000 - ₹5,000$), `LOW` ($< ₹1,000$).

### 2.2 Diagnoser Service (`app.services.diagnoser.py`)
- Prompts Claude 3.5 Sonnet / Claude Sonnet 4 with an exhaustive classification schema across 8 failure categories:
  - `SOFT_DECLINE_INSUFFICIENT_FUNDS`
  - `SOFT_DECLINE_3DS_TIMEOUT`
  - `HARD_DECLINE_FRAUD_RISK`
  - `HARD_DECLINE_INVALID_CARD`
  - `HARD_DECLINE_CARD_STOLEN`
  - `CHECKOUT_ABANDONMENT`
  - `SUBSCRIPTION_MANDATE_FAILURE`
  - `UNKNOWN`
- Extracts structured JSON: `{ root_cause, confidence_score, is_recoverable, llm_reasoning }`.

### 2.3 Guardrail Engine (`app.services.guardrail.py`)
- **Zero-Tolerance Hard Decline Firewall:** If `root_cause` starts with `HARD_DECLINE_` or raw message contains fraud/stolen/invalid indicators, recovery actions are immediately vetoed and routed to the Human Exception Queue.
- **Maximum 3 Retries:** Enforces `retry_count < 3`.
- **Minimum 6-Hour Cooldown:** Blocks immediate soft decline retries if prior attempt occurred $< 6$ hours ago.

### 2.4 Decider Service (`app.services.decider.py`)
- Maps diagnosis to one of four bounded recovery actions:
  - `IMMEDIATE_RETRY` (e.g. transient gateway blips)
  - `SCHEDULED_RETRY_WITH_NUDGE` (e.g. salary credit window, OTP retry)
  - `NUDGE_ONLY` (e.g. checkout abandonment recovery link)
  - `ESCALATE_TO_EXCEPTION` (hard declines and exhausted retries)

### 2.5 Message Generator (`app.services.message_generator.py`)
- Synthesizes culturally contextual nudges in **Hinglish**, **Hindi**, and **English**.
- Enforces strict constraints:
  - Length: strictly $\le 160$ characters.
  - Template placeholder: `{payment_link}` preserved for Razorpay URL injection.
  - Tonal progression: `gentle` (Attempt 1) $\rightarrow$ `firm` (Attempt 2) $\rightarrow$ `final` (Attempt 3).

### 2.6 Razorpay Client & Action Executor (`app.integrations.razorpay_client.py`, `app.services.action_executor.py`)
- Creates Razorpay Standard Payment Links via official Python SDK.
- Dual-mode operation:
  - Live Razorpay Sandbox / Production keys when provided in `.env`.
  - Fully offline `SIMULATION_MODE=true` generating authentic `https://rzp.io/i/{slug}` short URLs without external dependencies.
- Handles incoming Razorpay webhooks at `/webhook/razorpay` (`payment_link.paid`, `payment_link.cancelled`, `payment_link.expired`).

### 2.7 Outcome Model & Baseline Runner (`app.services.outcome_model.py`, `app.services.baseline_runner.py`)
- **Outcome Model:** Empirical probabilistic model directly calibrated on published Razorpay, RBI, and NPCI payment recovery benchmarks (see [`METHODOLOGY.md`](file:///Users/pritthacker/recovery-copilot/METHODOLOGY.md)).
- **Baseline Runner:** Implements the control benchmark (naive 3x blind immediate retry without delay, diagnosis, or nudges).
- Mathematically proves $\ge 20-37\text{ percentage points}$ recovery rate uplift and significant incremental revenue recovery.

---

## 3. Data Schema & Models

All models are defined with strict Pydantic v2 validation:

| Model | Purpose | Key Attributes |
| :--- | :--- | :--- |
| `Transaction` | Ingested payment failure | `transaction_id`, `customer_id`, `amount`, `channel`, `raw_gateway_message`, `status`, `retry_count`, `customer_language_pref` |
| `Diagnosis` | LLM diagnosis result | `root_cause`, `confidence_score`, `is_recoverable`, `llm_reasoning` |
| `Decision` | Strategy decider output | `action`, `scheduled_delay_seconds`, `nudge_channel`, `nudge_tone`, `reasoning` |
| `AuditLog` | Immutable event trail | `transaction_id`, `timestamp`, `diagnosis`, `guardrail_checks`, `decision`, `razorpay_action_ref`, `payment_link_url`, `nudge_message_sent`, `outcome` |

---

## 4. Frontend Cockpit Architecture

Built with React 18, Vite, TypeScript, and TailwindCSS v3:
- **`BatchFeed.tsx` (Column 1, 30%):** Searchable, filterable list of 60 synthetic transactions with live outcome status badges.
- **`ReasoningConsole.tsx` (Column 2, 42%):** Live streaming cognitive radar detailing Detection $\rightarrow$ Diagnosis $\rightarrow$ Guardrail Check $\rightarrow$ Strategy $\rightarrow$ Simulated WhatsApp Nudge.
- **`MetricsPanel.tsx` (Column 3, 28%):** Side-by-side scorecard displaying Agent vs Baseline uplift, net salvaged revenue, and 0-violation safety compliance.
- **`ExceptionTable.tsx` (Bottom Drawer):** Slide-up table isolating all escalated hard declines and retry rejections.
- **`AuditTimeline.tsx` (Modal):** Full chronological decision lineage with copyable JSON.
- **Real-Time Streaming:** Server-Sent Events (SSE) stream over `POST /api/batch/run`.
