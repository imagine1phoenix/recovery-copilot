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
  metadata: Record<string, any>;
}

export type RootCause =
  | 'SOFT_DECLINE_INSUFFICIENT_FUNDS'
  | 'SOFT_DECLINE_3DS_TIMEOUT'
  | 'HARD_DECLINE_FRAUD_RISK'
  | 'HARD_DECLINE_INVALID_CARD'
  | 'HARD_DECLINE_CARD_STOLEN'
  | 'CHECKOUT_ABANDONMENT'
  | 'SUBSCRIPTION_MANDATE_FAILURE'
  | 'UNKNOWN';

export interface Diagnosis {
  root_cause: RootCause;
  confidence_score: number;
  is_recoverable: boolean;
  llm_reasoning: string;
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
  wasted_hard_decline_retries?: number;
}

export interface ComparisonMetrics {
  agent: RunMetrics;
  baseline: RunMetrics;
  uplift_percentage_points: number;
  additional_revenue_recovered: number;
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
