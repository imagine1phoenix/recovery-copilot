export type FailureStatus = 'failed' | 'abandoned' | 'pending' | 'resolved';

export interface Transaction {
  transaction_id: string;
  customer_id: string;
  amount: number;
  currency: string;
  channel: 'upi' | 'card' | 'netbanking' | 'subscription' | 'checkout';
  raw_gateway_message: string;
  status: FailureStatus;
  retry_count: number;
  last_retry_at: string | null;
  customer_language_pref: 'english' | 'hinglish' | 'hindi';
  customer_phone?: string;
  metadata?: Record<string, any>;
}

export type RootCause =
  | 'SOFT_DECLINE_INSUFFICIENT_FUNDS'
  | 'SOFT_DECLINE_3DS_TIMEOUT'
  | 'HARD_DECLINE_FRAUD'
  | 'HARD_DECLINE_FRAUD_RISK'
  | 'HARD_DECLINE_INVALID_CARD'
  | 'HARD_DECLINE_CARD_STOLEN'
  | 'CHECKOUT_ABANDONMENT'
  | 'SUBSCRIPTION_MANDATE_FAILURE'
  | 'UNKNOWN';

export interface Diagnosis {
  transaction_id?: string;
  root_cause: RootCause;
  confidence_score: number;
  is_recoverable: boolean;
  llm_reasoning: string;
  key_factors?: string[];
}

export interface GuardrailCheckResult {
  passed: boolean;
  reason: string | null;
  checks?: {
    retry_count_ok?: boolean;
    not_hard_decline?: boolean;
    cooldown_ok?: boolean;
  };
}

export type RecoveryAction =
  | 'IMMEDIATE_RETRY'
  | 'SCHEDULED_RETRY_WITH_NUDGE'
  | 'NUDGE_ONLY'
  | 'ESCALATE_TO_EXCEPTION';

export interface Decision {
  action: RecoveryAction;
  scheduled_delay_seconds: number;
  nudge_channel: 'whatsapp' | 'sms' | null;
  nudge_tone: 'gentle' | 'firm' | 'final' | null;
  reasoning: string;
}

export interface AuditLog {
  transaction_id: string;
  amount?: number;
  timestamp: string;
  raw_gateway_message: string;
  diagnosis: Diagnosis;
  guardrail_checks: GuardrailCheckResult;
  decision: Decision;
  razorpay_action_ref?: string | null;
  razorpay_payment_id?: string | null;
  webhook_verified_at?: string | null;
  payment_link_url?: string | null;
  whatsapp_deep_link?: string | null;
  voice_script?: string | null;
  nudge_message_sent?: string | null;
  outcome: 'RECOVERED' | 'FAILED' | 'PENDING' | 'ESCALATED';
}

export interface RunMetrics {
  total_transactions: number;
  processed_count: number;
  recovered_count: number;
  failed_count: number;
  recovery_rate: number;
  amount_recovered: number;
  total_at_risk_amount: number;
  escalated_count: number;
  guardrail_blocks_count: number;
  guardrail_violations_count: number;
  contact_attempts: number;
}

export interface ProductionViability {
  avg_tokens_per_txn: number;
  avg_cost_per_recovery_inr: number;
  p95_latency_seconds: number;
  total_ai_cost_inr: number;
  roi_multiplier: number;
  roi_formula: string;
}

export interface ComparisonMetrics {
  agent: RunMetrics;
  baseline: RunMetrics;
  uplift_percentage_points: number;
  additional_revenue_recovered: number;
  production_viability?: ProductionViability;
}

export interface AgentStreamEvent {
  event:
    | 'START'
    | 'STEP_DETECT'
    | 'STEP_DIAGNOSE'
    | 'STEP_GUARDRAIL'
    | 'STEP_DECIDE'
    | 'STEP_NUDGE'
    | 'STEP_EXECUTE'
    | 'TXN_COMPLETED'
    | 'ALL_COMPLETED';
  transaction_id?: string;
  data?: any;
}

export interface PTPClassificationResult {
  transaction_id: string;
  original_message: string;
  intent:
    | 'PROMISE_TO_PAY'
    | 'DISPUTE_ALREADY_PAID'
    | 'REQUEST_DISCOUNT'
    | 'INSUFFICIENT_FUNDS_WAIT'
    | 'WRONG_NUMBER'
    | 'CANCEL_ORDER'
    | 'UNKNOWN';
  promised_datetime_description?: string | null;
  scheduled_resume_delay_seconds: number;
  sentiment: 'cooperative' | 'neutral' | 'frustrated';
  recommended_action:
    | 'PAUSE_AND_SCHEDULE_PTP'
    | 'TRIGGER_UTR_RECONCILIATION'
    | 'OFFER_MERCHANT_DISCOUNT'
    | 'ESCALATE_TO_HUMAN'
    | 'CANCEL_AND_ARCHIVE';
  llm_reasoning: string;
  confidence_score: number;
}

export interface B2BInvoice {
  invoice_id: string;
  company_name: string;
  gstin: string;
  contact_person: string;
  contact_phone: string;
  contact_email: string;
  amount: number;
  base_amount: number;
  gst_amount: number;
  tds_rate_pct: number;
  days_overdue: number;
  payment_terms: 'Net-15' | 'Net-30' | 'Net-45' | 'Net-60';
  ageing_bucket: '1-15 Days' | '16-30 Days' | '31-60 Days' | '60+ Days';
  status: 'overdue' | 'reminded' | 'ptp_promised' | 'paid' | 'disputed';
  payment_link_url?: string;
  last_reminder_sent_at?: string;
}

export interface KillSwitchStatus {
  is_active: boolean;
  activated_at: string | null;
  activated_by: string;
  reason: string;
  diverted_count: number;
  policy: string;
  regulatory_framework: string;
}


