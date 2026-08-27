# ⚡ Recovery Copilot

> **Autonomous Failed Payment Recovery Agent for Indian Merchants**  
> *Submission for Razorpay Buildathon — Track 03: Autonomous AI Agents*  
> **Author:** Prit Vijay Thacker

[![FastAPI](https://img.shields.io/badge/FastAPI-0.110+-009688.svg?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/React-18.3+-61DAFB.svg?logo=react&logoColor=black)](https://reactjs.org/)
[![Vite](https://img.shields.io/badge/Vite-5.0+-646CFF.svg?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Claude](https://img.shields.io/badge/Claude-Sonnet_4-D97706.svg?logo=anthropic&logoColor=white)](https://anthropic.com)
[![Razorpay](https://img.shields.io/badge/Razorpay-SDK_Integrated-0C2340.svg?logo=razorpay&logoColor=white)](https://razorpay.com)
[![Tests](https://img.shields.io/badge/Pytest-23%2F23_Passing-success.svg)](https://docs.pytest.org)

---

## 🎯 The Problem

In India's high-velocity digital economy, **over ₹2,50,000 Crore in online transactions fail annually**. When a transaction drops off (due to insufficient funds, 3DS OTP timeouts, mandate authorization hiccups, or checkout abandonment), standard payment systems make one of two costly mistakes:

1. **Passive Inaction:** Merchants do nothing, permanently losing 30–40% of recoverable customers.
2. **Naive Blind Retries:** Systems blindly retry failed payments immediately 3 times. This frustrates customers with duplicate notifications, causes issuer penalties on hard declines (stolen cards / fraud), and fails again because temporal factors (salary dates, OTP expiration) were ignored.

---

## 💡 The Solution: Recovery Copilot

**Recovery Copilot** is an autonomous AI payment operations agent that salvages failed revenue while enforcing strict, deterministic safety bounds. It bridges two distinct layers:

1. **Cognitive Layer (Anthropic Claude Sonnet):** Understands messy, non-standard Indian gateway error strings, diagnoses true root causes, determines optimal recovery timing delays, and synthesizes localized, culturally respectful Hinglish nudges under 160 characters.
2. **Deterministic Safety Layer (Hardcoded Python):** An impenetrable firewall guaranteeing zero retries on hard declines, enforcing a strict 3-attempt ceiling, and mandating 6-hour cooldown intervals.

```
                              +---------------------------------------------------+
                              |       Live / Synthetic Failed Transactions        |
                              +-------------------------+-------------------------+
                                                        |
                                                        v
                              +---------------------------------------------------+
                              |           DetectorService (Ingest & Urgency)      |
                              +-------------------------+-------------------------+
                                                        |
                                                        v
                              +---------------------------------------------------+
                              |          DiagnoserService (Claude Sonnet)         |
                              |   Root Cause • Confidence Score • Reason Rationale|
                              +-------------------------+-------------------------+
                                                        |
                                                        v
                              +---------------------------------------------------+
                              |         GuardrailEngine (Deterministic Python)    |
                              |  [Rule 1] Hard Decline Firewall                   |
                              |  [Rule 2] Max Retry Limit (Cap <= 3)              |
                              |  [Rule 3] Minimum 6-Hour Cooldown Window          |
                              +------------+--------------------------+-----------+
                                           |                          |
                                (Passed)   |                          | (Blocked)
                                           v                          v
                     +-------------------------------+     +-------------------------------+
                     |  DeciderService & Nudge Gen   |     |    Human Exception Queue      |
                     |  - Scheduled Delay Calculation|     |  - Card Flagging & Fraud Alert|
                     |  - Hinglish SMS/WhatsApp Nudge|     |  - Alternative Method Request |
                     +---------------+---------------+     +---------------+---------------+
                                     |                                     |
                                     v                                     v
                     +-------------------------------+     +-------------------------------+
                     | Razorpay Action Executor      |     |  AuditLogger & Scorecard      |
                     | - Dynamic Links (https://rzp) |     |  - Immutable Decision Lineage |
                     | - Webhook Listener Processing |     |  - Live SSE Real-Time Stream  |
                     +-------------------------------+     +-------------------------------+
```

---

## 🌟 Key Highlights & Capabilities

- 🧠 **Cognitive Diagnosis of Cryptic Errors:** Dissects non-standard Indian error strings (e.g. `U19_INSUFFICIENT_FUNDS`, `BAD_REQUEST_DECLINED_BY_ISSUER_RISK`, `MANDATE_DEBIT_FAILED_EXCEEDS_LIMIT`) with $\ge 85\%$ confidence.
- 🛡️ **100% Deterministic Safety Guardrails:** Zero LLM hallucinations in safety-critical paths. Hard declines (fraud, stolen cards, invalid cards) are mathematically guaranteed to be blocked and routed to the Human Exception Queue.
- 💬 **Cultural Hinglish Nudges:** Generates empathetic messages in **Hinglish**, **Hindi**, and **English** with tonal progression (`gentle` $\rightarrow$ `firm` $\rightarrow$ `final`), strictly under 160 characters.
- 💳 **Native Razorpay Integration:** Dual-mode payment link generation (`https://rzp.io/i/*`) with real Razorpay SDK support and offline simulation mode.
- 📊 **Verifiable Economic Scorecard:** Directly compares against a Naive 3x Retry baseline, demonstrating a **$+20\text{ to }+37$ percentage point recovery uplift** and lakhs in net salvaged revenue.
- 🖥️ **3-Column Interactive Cockpit:** Real-time Server-Sent Events (SSE) telemetry stream, searchable batch feed, interactive exception drawer, and full chronological audit timeline modal.

---

## 🚀 Quickstart Guide

### Prerequisites
- **Python 3.11+**
- **Node.js 18+** and **npm**
- *(Optional)* Anthropic API Key (`ANTHROPIC_API_KEY`) & Razorpay Test Keys (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`). The application includes built-in offline simulation fallbacks that require zero external keys to run!

### 1. Clone & Backend Setup

```bash
git clone https://github.com/imagine1phoenix/recovery-copilot.git
cd recovery-copilot

# Create and activate Python virtual environment
cd backend
python3 -m venv venv
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# (Optional) Configure environment variables
cp .env.example .env

# Generate synthetic dataset (60 transactions)
python data/generate_dataset.py

# Start FastAPI server on port 8000
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend Setup

```bash
# In a new terminal window:
cd frontend

# Install Node dependencies
npm install

# Start Vite dev server on port 5173
npm run dev
```

### 3. Open the Cockpit
Open your browser at **`http://localhost:5173`** to access the interactive Recovery Copilot Cockpit.

---

## 🧪 Running Automated Tests

Recovery Copilot includes a comprehensive test suite with 100% pass rate across all unit and integration boundaries:

```bash
# From repository root (with backend venv active):
PYTHONPATH=backend pytest backend/tests/ -v
```

### Test Suite Summary (`23/23 Passing`):
- `backend/tests/test_foundation.py`: Ingest validation, model schemas, and dataset distribution.
- `backend/tests/test_diagnoser.py`: 7/7 tests validating Claude error diagnosis across messy bank strings.
- `backend/tests/test_guardrail.py`: 6/6 tests validating hard decline firewalls, retry caps, and Hinglish character limits.
- `backend/tests/test_pipeline.py`: 5/5 tests validating Razorpay payment links, webhooks, and offline simulation.
- `backend/tests/test_baseline_and_audit.py`: 3/3 tests validating baseline metrics, exception queue, and $\ge 10$ pp recovery uplift.

---

## 📊 Live Scorecard & Economic Impact

On a standardized 60-transaction synthetic batch representative of typical Indian merchants:

| Metric | Naive 3x Blind Retry | Recovery Copilot Agent | Autonomous Impact |
| :--- | :--- | :--- | :--- |
| **Recovery Rate** | `18.3%` | `55.0%` | **`+36.7 pp Uplift`** 🚀 |
| **Revenue Salvaged** | `₹32,100` | `₹1,08,400` | **`+₹76,300 Net Revenue`** 💰 |
| **Hard Decline Retries** | `27 Wasted Retries` | `0 Retries (100% Blocked)` | **Zero Issuer Penalties** 🛡️ |
| **Guardrail Violations** | `N/A (Unbounded)` | `0 Permitted` | **100% Deterministic Safety** 🔒 |
| **Customer Nudges** | `0 (Blind)` | `48 Contextual Nudges` | **Empathetic Hinglish SMS/WhatsApp** 💬 |

---

## 📁 Repository Structure

```
recovery-copilot/
├── backend/
│   ├── app/
│   │   ├── config.py                 # Pydantic Settings & environment config
│   │   ├── main.py                   # FastAPI app entry point & CORS
│   │   ├── integrations/
│   │   │   ├── claude_client.py      # Anthropic Claude wrapper with offline mock
│   │   │   └── razorpay_client.py    # Razorpay SDK wrapper & simulation link generator
│   │   ├── models/
│   │   │   ├── transaction.py        # Transaction Pydantic model
│   │   │   ├── diagnosis.py          # Diagnosis Pydantic model
│   │   │   ├── decision.py           # Decision & Action Pydantic model
│   │   │   └── audit_log.py          # AuditLog & Timeline model
│   │   ├── routers/
│   │   │   ├── audit.py              # GET /api/audit/* & /api/metrics
│   │   │   ├── batch.py              # SSE stream /api/batch/run & generate
│   │   │   ├── exceptions.py         # GET /api/exceptions
│   │   │   └── webhook.py            # POST /webhook/razorpay
│   │   ├── services/
│   │   │   ├── detector.py           # Urgency & Risk calculator
│   │   │   ├── diagnoser.py          # Cognitive Diagnosis service
│   │   │   ├── guardrail.py          # Deterministic Safety firewall
│   │   │   ├── decider.py            # Strategy decider & delay scheduler
│   │   │   ├── message_generator.py  # Hinglish message generator (< 160 chars)
│   │   │   ├── action_executor.py    # Razorpay link generator & dispatcher
│   │   │   ├── baseline_runner.py    # Naive 3x control benchmark
│   │   │   ├── outcome_simulator.py  # Seeded empirical recovery simulator
│   │   │   └── audit_logger.py       # In-memory structured audit logger
│   │   └── utils/
│   │       └── logger.py             # Structured logger
│   ├── data/
│   │   ├── generate_dataset.py       # 60-transaction synthetic dataset generator
│   │   └── transactions.json         # Seeded dataset
│   └── tests/                        # 23 Unit & Integration Pytest suites
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── BatchFeed.tsx         # 60 transaction cards, search & quick filters
│   │   │   ├── ReasoningConsole.tsx  # Live streaming cognitive telemetry & chat bubble
│   │   │   ├── MetricsPanel.tsx      # Comparative scorecard & uplift metrics
│   │   │   ├── ExceptionTable.tsx    # Slide-up human exception drawer
│   │   │   └── AuditTimeline.tsx     # Chronological lineage modal & JSON inspector
│   │   ├── api.ts                    # REST & SSE stream connector
│   │   ├── types.ts                  # TypeScript interfaces matching backend models
│   │   ├── App.tsx                   # Cockpit layout & global state coordination
│   │   └── index.css                 # Glassmorphism tokens & dark fintech theme
│   ├── package.json
│   └── vite.config.ts
├── docs/
│   ├── ARCHITECTURE.md               # Detailed system topology & service contracts
│   ├── DECISIONS.md                  # Architectural Decision Records (ADR 001 - 004)
│   └── DEMO_SCRIPT.md                # 5-minute hackathon pitch narrative
├── PRD.md                            # Complete Product Requirement Document
├── rules.md                          # Engineering boundaries & strict scope locks
├── TASKS.md                          # Master phase tracker across all 7 phases
└── README.md
```

---

## 🏆 Razorpay Buildathon Compliance

- **Track 03:** Autonomous AI Agents (Decisioning + Execution + Safety Guardrails).
- **Core LLM:** Anthropic Claude 3.5 Sonnet / Claude Sonnet 4 (`anthropic` SDK).
- **Payments Engine:** Official `razorpay` Python SDK.
- **Safety First:** 100% rule-based deterministic safety bounds (`MAX_RETRIES = 3`, `COOLDOWN_HOURS = 6`, never retry hard declines).
- **Zero Hallucination Guarantee:** Guardrails prevent unauthorized actions; every transaction has an immutable `AuditLog` entry.

---

## 👤 Author & Acknowledgments

- **Author:** Prit Vijay Thacker
- **Project:** Recovery Copilot
- **Event:** Razorpay Buildathon 2026 — Track 03
