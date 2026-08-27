export type RootCause =
  | 'SOFT_DECLINE_INSUFFICIENT_FUNDS'
  | 'SOFT_DECLINE_3DS_TIMEOUT'
  | 'HARD_DECLINE_FRAUD'
  | 'HARD_DECLINE_INVALID_CARD'
  | 'CHECKOUT_ABANDONMENT'
  | 'SUBSCRIPTION_MANDATE_FAILURE'
  | 'UNKNOWN';

export type ActionType =
  | 'IMMEDIATE_RETRY'
  | 'SCHEDULED_RETRY_WITH_NUDGE'
  | 'NUDGE_ONLY'
  | 'ESCALATE_TO_EXCEPTION';

export type LanguagePref = 'en' | 'hi' | 'hinglish';
export type ChannelType = 'checkout' | 'subscription';
export type PriorResponse = 'responsive' | 'slow' | 'silent';
export type TxnStatus = 'failed' | 'abandoned' | 'pending';
export type OutcomeType = 'RECOVERED' | 'FAILED' | 'PENDING' | 'ESCALATED';

export interface Transaction {
  transaction_id: string;
  amount: number;
  currency: string;
  raw_gateway_message: string;
  customer_id: string;
  customer_phone: string;
  customer_language_pref: LanguagePref;
  timestamp: string;
  channel: ChannelType;
  prior_response_pattern: PriorResponse;
  retry_count: number;
  status: TxnStatus;
}

export interface Diagnosis {
  transaction_id: string;
  root_cause: RootCause;
  is_recoverable: boolean;
  confidence_score: number;
  llm_reasoning: string;
}

export interface Decision {
  transaction_id: string;
  action: ActionType;
  scheduled_delay_seconds: number;
  nudge_channel?: 'whatsapp_sim' | 'sms_sim' | 'none' | null;
  nudge_language?: LanguagePref | null;
  nudge_tone?: 'gentle' | 'firm' | 'final' | null;
  reasoning: string;
  confidence: number;
}

export interface GuardrailChecks {
  passed: boolean;
  reason: string;
  checks: {
    retry_count_ok: boolean;
    not_hard_decline: boolean;
    cooldown_passed: boolean;
  };
}

export interface AuditLog {
  transaction_id: string;
  timestamp: string;
  raw_gateway_message: string;
  diagnosis: Diagnosis;
  guardrail_checks: GuardrailChecks;
  decision: Decision;
  razorpay_action_ref?: string | null;
  payment_link_url?: string | null;
  nudge_message_sent?: string | null;
  outcome: OutcomeType;
}

export interface RunMetrics {
  total_transactions: number;
  processed_count: number;
  recovered_count: number;
  recovery_rate: number;
  amount_recovered: number;
  total_at_risk_amount: number;
  escalated_count: number;
  guardrail_blocks_count: number;
  guardrail_violations_count: number;
  contact_attempts: number;
}

export interface ComparisonMetrics {
  agent: RunMetrics;
  baseline: RunMetrics;
  uplift_percentage_points: number;
  additional_revenue_recovered: number;
}

export interface AgentStreamEvent {
  type: 'DIAGNOSING' | 'GUARDRAIL_EVAL' | 'DECIDING' | 'NUDGE_GENERATED' | 'PAYMENT_LINK_CREATED' | 'COMPLETED';
  transaction_id: string;
  step_title: string;
  content: string;
  diagnosis?: Diagnosis;
  guardrail_checks?: GuardrailChecks;
  decision?: Decision;
  audit_log?: AuditLog;
  current_metrics?: RunMetrics;
}
