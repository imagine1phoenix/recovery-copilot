# 5-Minute Hackathon Demo Script: Recovery Copilot

> **Razorpay Buildathon — Track 03: Autonomous AI Agents**  
> **Presenter:** Prit Vijay Thacker  
> **Target Audience:** Hackathon Judges, Payment Engineers, E-Commerce Founders

---

## 🕒 Timestamped Demo Progression (Total Time: ~4:30)

```
0:00 - 0:45 | The ₹2,50,000 Crore Problem in Indian Payments
0:45 - 1:30 | Solution Architecture: Cognitive Brain + Deterministic Firewall
1:30 - 2:45 | Live Demo Walkthrough: Autonomous Recovery in Action
2:45 - 3:30 | Safety in Practice: The Zero-Tolerance Hard Decline Firewall
3:30 - 4:15 | The Scorecard: Proving +30% Uplift Over Naive Retries
4:15 - 4:45 | Conclusion & Hackathon Track Alignment
```

---

## Act 1: The Problem (0:00 – 0:45)
**Screen:** Show the dashboard hero banner with `₹4,28,900 At Risk` across 60 transactions.

**Speaker:**
> *"Every single day, Indian merchants lose thousands of crores to failed payments. When a payment fails, traditional payment systems make one of two mistakes:*
> 1. *They do nothing, and the customer abandons the cart.*
> 2. *Or they blindly retry the payment 3 times immediately.*
>
> *Blind retries fail because if a user has insufficient balance or their 3DS OTP timed out, an immediate retry fails again. Worse, if a card was stolen or flagged for fraud, blindly retrying triggers merchant penalties and issuer strikes.*
>
> *Introducing **Recovery Copilot**: an autonomous AI agent that thinks like a payment operations specialist, respects deterministic safety guardrails, and recovers revenue on autopilot."*

---

## Act 2: Solution Architecture (0:45 – 1:30)
**Screen:** Point out the top header tags: `Track 03 • Autonomous AI Agent`, `Claude Sonnet 4`, `Deterministic Guardrails Active`.

**Speaker:**
> *"Recovery Copilot separates intelligence into two strict layers:*
> - *The **Cognitive Layer** powered by Anthropic Claude reads cryptic, non-standard Indian gateway error strings, diagnoses the true root cause, schedules optimal retry windows (like salary credit days or 3DS cooldowns), and crafts culturally contextual Hinglish nudges.*
> - *The **Deterministic Safety Layer** is hardcoded in Python. It guarantees with mathematical certainty: zero retries on hard declines, maximum 3 attempts per transaction, and mandatory cooldown windows."*

---

## Act 3: Live Demo — Autonomous Pipeline (1:30 – 2:45)
**Action:** Click the blue `[⚡ Run Agent Pipeline]` button. Watch the live SSE stream animate cards and print real-time telemetry into the Reasoning Console.

**Speaker:**
> *"Let's watch Recovery Copilot process our batch of 60 live failed transactions.*
> 
> *Notice the center Reasoning Console streaming in real time:*
> 1. *Here is `txn_001` — a UPI Insufficient Funds error. Claude diagnoses `SOFT_DECLINE_INSUFFICIENT_FUNDS` with 89% confidence.*
> 2. *The Guardrail Engine verifies all 3 safety rules: Retry cap OK, No hard decline, Cooldown OK.*
> 3. *The Decider schedules a delayed retry with a custom nudge.*
> 4. *Look at the simulated customer notification: generated in natural Hinglish under 160 characters with a live, secure Razorpay Payment Link (`https://rzp.io/i/...`)."*

---

## Act 4: Safety & Exception Queue (2:45 – 3:30)
**Action:** Click the red `[⚠️ Exceptions (12)]` button in the top bar to open the slide-up Exception Drawer.

**Speaker:**
> *"Now let's see how Recovery Copilot handles high-risk transactions.*
>
> *Here in our Human Exception Queue, 12 transactions were blocked from auto-retrying. Why?*
> - *Look at `txn_003` and `txn_015`: Stolen card and CVV mismatch. The guardrail immediately vetoed retrying to protect merchant chargeback ratios.*
> - *Recovery Copilot recommends clear merchant actions: 'Flag card for security; request customer to supply a different payment instrument.'*
> - *Clicking 'Inspect Audit' opens an immutable, timestamped chronological decision lineage with copyable JSON for compliance officers."*

---

## Act 5: The Economic Delta Scorecard (3:30 – 4:15)
**Screen:** Close the drawer and focus on the Right Column `[Recovery Scorecard]`.

**Speaker:**
> *"Finally, let's look at the financial results.*
> - *The **Naive 3x Retry Baseline** recovered only **18.3%** of transactions and wasted 27 attempts on fraudulent cards.*
> - * **Recovery Copilot** recovered **55.0%** of transactions — delivering a **+36.7 percentage point recovery uplift** and recovering over **₹76,000 in net incremental revenue** on just a single 60-transaction batch!*
> - *Most importantly: **0 Guardrail Violations** permitted."*

---

## Act 6: Conclusion (4:15 – 4:45)
**Speaker:**
> *"Recovery Copilot proves that autonomous AI agents can operate safely in mission-critical fintech workflows when backed by deterministic guardrails.*
> *Built with FastAPI, Anthropic Claude Sonnet, Razorpay Python SDK, and React 18 with TailwindCSS.*
> *Thank you, and we welcome your questions!"*
