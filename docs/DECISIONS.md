# Architectural Decision Records (ADR)
# Project: Recovery Copilot (Razorpay Buildathon Track 03)

This log documents all key technical and architectural decisions made throughout the design and development of Recovery Copilot.

---

## ADR-001: Hybrid Architecture (LLM Cognitive Judgment vs. Deterministic Guardrails)
- **Status:** Approved / Implemented
- **Date:** 2026-08-27
- **Context:** Payment failures in Indian digital commerce contain ambiguous gateway error strings and multi-layered reasons (e.g. balance issues, 3DS OTP timeouts, mandate limits). However, retrying payments involves financial risk, fraud exposure, and merchant bank penalties.
- **Decision:** Split the decision pipeline into two strictly separated stages:
  1. **LLM Cognitive Layer (Claude Sonnet 4):** Evaluates unstructured gateway strings, infers root cause, scores confidence, and generates culturally attuned Hinglish recovery nudges.
  2. **Deterministic Safety Layer (`GuardrailEngine`):** Hardcoded Python safety rules that veto any LLM suggestion if:
     - The root cause is a hard decline (`HARD_DECLINE_FRAUD`, `HARD_DECLINE_INVALID_CARD`).
     - The transaction retry count has reached `MAX_RETRIES` (3).
     - The cooldown period of 6 hours has not passed.
- **Consequences:** Financial and compliance bounds are 100% deterministic and cannot be bypassed by prompt injection or model hallucination.

---

## ADR-002: Zero-Database In-Memory + JSON Persistence Strategy
- **Status:** Approved / Implemented
- **Date:** 2026-08-27
- **Context:** The application is built for hackathon demonstration, reproducible benchmarking against naive baselines, and instant zero-dependency deployment.
- **Decision:** Store the batch of 60 transactions in `backend/data/transactions.json` and persist audit logs in structured JSON format with in-memory caching.
- **Consequences:** Zero database setup or migration overhead for evaluators. 100% deterministic reproducibility across demo runs.

---

## ADR-003: Dual-Mode Payment Execution (Razorpay Sandbox + Mock Simulation)
- **Status:** Approved / Implemented
- **Date:** 2026-08-27
- **Context:** Live demo environments and CI pipelines may lack active Razorpay sandbox API credentials or face network intermittency during presentations.
- **Decision:** Implement a dual-mode `RazorpayClient`. When `SIMULATION_MODE=true` (or when keys are missing), the client generates authentic-looking `https://rzp.io/i/sim_...` payment links with realistic payload responses without external network calls.
- **Consequences:** Seamless evaluator experience without breaking when external API rate limits or keys are unavailable.

---

## ADR-004: Multilingual Hinglish Cultural Adaptation for Payment Nudges
- **Status:** Approved / Implemented
- **Date:** 2026-08-27
- **Context:** Indian consumers respond significantly better to Roman-script Hindi-English mix ("Hinglish") for payment drop-offs than formal English or pure Devanagari Hindi.
- **Decision:** Support 3 language modes (`en`, `hi`, `hinglish`) and 3 tone tiers (`gentle`, `firm`, `final`) constrained under 160 characters (SMS/WhatsApp compatible) with `{payment_link}` placeholders.
- **Consequences:** Maximizes recovery conversion while adhering to Indian digital communication norms.
