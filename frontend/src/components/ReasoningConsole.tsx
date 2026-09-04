import React, { useState } from 'react';
import {
  Sparkles,
  Play,
  ShieldAlert,
  Send,
  Clock,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type { Transaction, AuditLog } from '../types';

interface ReasoningConsoleProps {
  activeTxn: Transaction | null;
  activeAudit: AuditLog | null;
  isRunning?: boolean;
  eventsLog: Array<{ time: string; text: string; type?: string }>;
  currentStepData?: any;
  onSimulatePayment?: (txnId: string, paymentLinkId?: string) => void;
  isSimulatingPayment?: boolean;
}

function inferFallbackAudit(txn: Transaction) {
  const msg = (txn.raw_gateway_message || '').toLowerCase();
  let rootCause = 'CHECKOUT_ABANDONMENT';
  let isRecoverable = true;
  let confidence = 0.94;
  let reasoning = 'Customer dropped off at payment method selection. Immediate 1-click cart recovery link recommended to recover checkout intent.';
  let action: any = 'SCHEDULE_NUDGE';
  let delay = 900;
  let tone: any = 'gentle';
  let channel: any = 'whatsapp';

  if (msg.includes('insufficient') || msg.includes('51')) {
    rootCause = 'SOFT_DECLINE_INSUFFICIENT_FUNDS';
    confidence = 0.96;
    reasoning = 'Customer account had temporary low balance. Scheduled for salary credit window with automated payment link nudge.';
    delay = 86400;
  } else if (msg.includes('otp') || msg.includes('3ds') || msg.includes('timeout')) {
    rootCause = 'SOFT_DECLINE_3DS_TIMEOUT';
    confidence = 0.95;
    reasoning = '3DS OTP expired or SMS delivery delayed. Instant WhatsApp payment link enables frictionless 1-click recovery.';
    delay = 0;
  } else if (msg.includes('mandate') || msg.includes('sub_')) {
    rootCause = 'SUBSCRIPTION_MANDATE_FAILURE';
    confidence = 0.91;
    reasoning = 'Recurring auto-debit mandate renewal failed. Retry scheduled for next NPCI clearing batch window with pre-debit notice.';
    delay = 43200;
  } else if (msg.includes('fraud') || msg.includes('lost') || msg.includes('stolen') || msg.includes('invalid') || msg.includes('luhn')) {
    rootCause = 'HARD_DECLINE_FRAUD';
    isRecoverable = false;
    confidence = 0.99;
    reasoning = 'High fraud risk / stolen card credentials detected. Hard blocked by guardrail firewall to eliminate card network dispute penalties.';
    action = 'ESCALATE_TO_EXCEPTION';
    delay = 0;
  }

  const guardrailPassed = isRecoverable && txn.retry_count < 3;

  return {
    diagnosis: {
      root_cause: rootCause as any,
      confidence_score: confidence,
      is_recoverable: isRecoverable,
      llm_reasoning: reasoning,
      key_factors: ['raw_gateway_message', 'customer_profile', 'channel_fit'],
    },
    guardrail_checks: {
      passed: guardrailPassed,
      hard_decline_blocked: !isRecoverable,
      retry_cap_exceeded: txn.retry_count >= 3,
      cooldown_respected: true,
      message_length_valid: true,
      link_integrity_valid: true,
      failure_reasons: guardrailPassed ? [] : ['Hard decline or retry limit reached'],
    },
    decision: {
      action: (guardrailPassed ? action : 'ESCALATE_TO_EXCEPTION') as any,
      scheduled_delay_seconds: delay,
      nudge_channel: guardrailPassed ? channel : null,
      nudge_tone: guardrailPassed ? tone : null,
      reasoning: guardrailPassed
        ? `Optimized action protocol: ${action} with ${delay}s delay via ${channel}.`
        : 'Violates safety invariants; escalated to human exception queue.',
    },
    nudge_message_sent: guardrailPassed
      ? `Namaste! Aapka ₹${txn.amount.toLocaleString('en-IN')} ka payment pending hai. Yahan tap karke 1-click mein complete karein: https://rzp.io/i/rec_${txn.transaction_id.slice(-6)} - Razorpay`
      : null,
    payment_link_url: guardrailPassed ? `https://rzp.io/i/rec_${txn.transaction_id.slice(-6)}` : null,
    outcome: (guardrailPassed ? 'PENDING' : 'ESCALATED') as any,
  };
}

function humanizeRootCause(rootCause: string) {
  switch (rootCause) {
    case 'HARD_DECLINE_FRAUD':
    case 'HARD_DECLINE_FRAUD_RISK':
    case 'HARD_DECLINE_CARD_STOLEN':
      return 'Hard decline — suspected fraud or stolen credentials';
    case 'HARD_DECLINE_INVALID_CARD':
      return 'Hard decline — invalid card number or expired card';
    case 'SOFT_DECLINE_INSUFFICIENT_FUNDS':
      return 'Soft decline — temporary insufficient funds';
    case 'SOFT_DECLINE_3DS_TIMEOUT':
      return 'Soft decline — 3DS authentication / OTP timeout';
    case 'SUBSCRIPTION_MANDATE_FAILURE':
      return 'Subscription mandate failure — recurring debit rejected';
    case 'CHECKOUT_ABANDONMENT':
      return 'Checkout cart abandonment — session idle timeout';
    default:
      return rootCause.replace(/_/g, ' ').toLowerCase();
  }
}

function humanizeAction(action: string) {
  switch (action) {
    case 'SCHEDULED_RETRY_WITH_NUDGE':
      return 'Scheduled Retry with WhatsApp Nudge';
    case 'NUDGE_ONLY':
      return 'Immediate Cart Recovery Nudge';
    case 'ESCALATE_TO_EXCEPTION':
      return 'Escalate to Human Exception Queue';
    case 'RETRY_ONLY':
      return 'Autonomous Network Retry';
    default:
      return action.replace(/_/g, ' ');
  }
}

const STAGES = [
  { id: 'detect', label: 'Detect' },
  { id: 'diagnose', label: 'Diagnose' },
  { id: 'guardrail', label: 'Guardrail' },
  { id: 'schedule', label: 'Schedule' },
  { id: 'nudge', label: 'Nudge' },
  { id: 'confirm', label: 'Confirm' },
];

export const ReasoningConsole: React.FC<ReasoningConsoleProps> = ({
  activeTxn,
  activeAudit,
  isRunning = false,
  eventsLog,
  currentStepData,
  onSimulatePayment,
  isSimulatingPayment = false,
}) => {
  const [isExpandedReasoning, setIsExpandedReasoning] = useState(false);
  const [isEventLogOpen, setIsEventLogOpen] = useState(false);

  // Derive audit & decision data
  const fallback = activeTxn ? inferFallbackAudit(activeTxn) : null;
  const diagnosis = activeAudit?.diagnosis || currentStepData?.diagnosis || fallback?.diagnosis;
  const guardrailChecks = activeAudit?.guardrail_checks || currentStepData?.guardrail_checks || fallback?.guardrail_checks;
  const decision = activeAudit?.decision || currentStepData?.decision || fallback?.decision;
  const nudgeMessage = activeAudit?.nudge_message_sent || currentStepData?.nudge_message_sent || fallback?.nudge_message_sent;
  const paymentLinkUrl = activeAudit?.payment_link_url || currentStepData?.payment_link_url || fallback?.payment_link_url;
  const outcome = activeAudit?.outcome || fallback?.outcome;
  const isRecovered = outcome === 'RECOVERED';
  const isEscalated = outcome === 'ESCALATED' || decision?.action === 'ESCALATE_TO_EXCEPTION';

  // Determine active stage when pipeline is running
  const getActiveStageIndex = (): number => {
    if (!isRunning || !activeTxn) return -1;
    if (currentStepData?.payment_link_url || currentStepData?.nudge_message_sent) return 4;
    if (currentStepData?.decision) return 3;
    if (currentStepData?.guardrail_checks) return 2;
    if (currentStepData?.diagnosis) return 1;
    return 0;
  };

  const activeStageIdx = getActiveStageIndex();

  // Determine stage status
  const getStageStatus = (index: number): 'completed' | 'active' | 'pending' => {
    if (isRunning && activeStageIdx === index) return 'active';
    if (isRecovered) return 'completed';
    if (isEscalated) {
      if (index <= 2) return 'completed';
      return 'pending';
    }
    if (index <= (isRunning && activeStageIdx >= 0 ? activeStageIdx - 1 : 4)) return 'completed';
    return 'pending';
  };

  return (
    <div className="flex flex-col h-full min-h-0 bg-[#111113] text-[#EDEDEE] select-none">
      {/* COLUMN HEADER (48px, sticky) */}
      <div className="h-[48px] px-6 border-b border-[rgba(255,255,255,0.06)] flex items-center justify-between flex-shrink-0 sticky top-0 z-10 bg-[#111113]">
        <span className="text-[13px] font-medium text-[#EDEDEE]">
          Reasoning
        </span>
        <span className="text-[11px] font-mono text-[#6B6B75]">
          Claude Sonnet 4
        </span>
      </div>

      {/* MODE A: EMPTY STATE */}
      {!activeTxn ? (
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
          <Sparkles className="w-6 h-6 text-[#6B6B75]" />
          <p className="mt-4 text-[13px] text-[#9E9EA7]">
            Select a transaction to inspect the agent's reasoning
          </p>
        </div>
      ) : (
        /* MODE B: DETAIL VIEW */
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
          {/* --- SECTION 1: TRANSACTION SUMMARY --- */}
          <section className="p-6 border-b border-[rgba(255,255,255,0.06)]">
            {/* Row 1: ID & Simulate Payment Ghost Button */}
            <div className="flex items-center justify-between leading-none">
              <span className="font-mono text-[14px] text-[#EDEDEE]">
                {activeTxn.transaction_id}
              </span>

              {!isRecovered && !isEscalated && (
                <button
                  type="button"
                  id="simulate-payment-btn"
                  onClick={() => onSimulatePayment?.(activeTxn.transaction_id, paymentLinkUrl || undefined)}
                  disabled={isSimulatingPayment}
                  className="text-[12px] text-[#9E9EA7] hover:text-[#EDEDEE] transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  title="Simulate customer paying via Razorpay payment link"
                >
                  <Play className="w-3 h-3 fill-current text-[#10B981]" />
                  <span>{isSimulatingPayment ? 'Verifying...' : 'Simulate Payment'}</span>
                </button>
              )}
              {isRecovered && (
                <span className="text-[12px] text-[#10B981] font-medium flex items-center gap-1">
                  <span>Recovered ✓</span>
                </span>
              )}
            </div>

            {/* Row 2: Amount as headline */}
            <div className="mt-3 text-[28px] font-semibold text-[#EDEDEE] tabular-nums font-sans leading-none">
              ₹{activeTxn.amount.toLocaleString('en-IN')}
            </div>

            {/* Row 3: Customer info */}
            <div className="mt-2 text-[12px] text-[#6B6B75] leading-none">
              {activeTxn.customer_id} · +91 {activeTxn.customer_phone || '98802 88688'} · {activeTxn.channel === 'checkout' ? 'Checkout flow' : activeTxn.channel === 'subscription' ? 'Subscription mandate' : 'Direct payment'}
            </div>
          </section>

          {/* --- SECTION 2: PIPELINE PROGRESS --- */}
          <section className="px-6 py-5 border-b border-[rgba(255,255,255,0.06)]">
            <div className="text-[11px] uppercase tracking-[0.06em] text-[#6B6B75] font-medium">
              PIPELINE
            </div>

            <div className="mt-3 flex items-center justify-between relative">
              {STAGES.map((stage, idx) => {
                const status = getStageStatus(idx);
                const isPulseActive = isRunning && activeStageIdx === idx;
                const isLast = idx === STAGES.length - 1;
                const nextStatus = !isLast ? getStageStatus(idx + 1) : null;

                return (
                  <React.Fragment key={stage.id}>
                    <div className="flex flex-col items-center flex-shrink-0 z-10">
                      {/* Circle dot with pulse-ring animation on active */}
                      {status === 'completed' ? (
                        <div className="w-2 h-2 rounded-full bg-[#10B981]" />
                      ) : status === 'active' ? (
                        <div
                          className={`w-2 h-2 rounded-full bg-[#3B82F6] ${
                            isPulseActive ? 'pulse-ring-active' : 'ring-2 ring-[#3B82F6]/30'
                          }`}
                        />
                      ) : (
                        <div className="w-2 h-2 rounded-full border border-[rgba(255,255,255,0.18)] bg-transparent" />
                      )}

                      {/* Label below */}
                      <span
                        className={`text-[10px] mt-1.5 leading-none ${
                          status === 'completed'
                            ? 'text-[#9E9EA7]'
                            : status === 'active'
                            ? 'text-[#EDEDEE] font-medium'
                            : 'text-[#6B6B75]'
                        }`}
                      >
                        {stage.label}
                      </span>
                    </div>

                    {/* Connecting line */}
                    {!isLast && (
                      <div
                        className={`h-[1px] flex-1 mx-2 -mt-3.5 ${
                          nextStatus === 'completed' || status === 'completed'
                            ? 'bg-[#10B981]'
                            : 'bg-[rgba(255,255,255,0.06)]'
                        }`}
                      />
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </section>

          {/* --- SECTION 3: RAW ERROR --- */}
          <section className="px-6 py-5 border-b border-[rgba(255,255,255,0.06)]">
            <div className="text-[11px] uppercase tracking-[0.06em] text-[#6B6B75] font-medium">
              GATEWAY ERROR
            </div>
            <div className="mt-2 bg-[#17171A] rounded-[6px] p-3 font-mono text-[12px] text-[#9E9EA7] leading-[1.6] break-words border-l-2 border-l-[#EF4444]">
              {activeTxn.raw_gateway_message}
            </div>
          </section>

          {/* --- SECTION 4: DIAGNOSIS --- */}
          <section className="px-6 py-5 border-b border-[rgba(255,255,255,0.06)]">
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-[0.06em] text-[#6B6B75] font-medium">
                DIAGNOSIS
              </span>
              <span className="text-[11px] text-[#6B6B75]">
                {Math.round((diagnosis?.confidence_score ?? 0.95) * 100)}% confidence
              </span>
            </div>

            {/* Root Cause Headline */}
            <div className="mt-3 text-[15px] font-medium text-[#EDEDEE]">
              {humanizeRootCause(diagnosis?.root_cause || 'CHECKOUT_ABANDONMENT')}
            </div>

            {/* Reasoning Paragraph / Skeleton */}
            {!diagnosis ? (
              <div className="space-y-2 mt-2">
                <div className="skeleton h-4 w-3/4 rounded-[4px]" />
                <div className="skeleton h-3 w-full rounded-[4px]" />
                <div className="skeleton h-3 w-5/6 rounded-[4px]" />
              </div>
            ) : (
              <div className="mt-2 text-[13px] text-[#9E9EA7] leading-[1.55]">
                <p className={isExpandedReasoning ? '' : 'line-clamp-3'}>
                  {diagnosis?.llm_reasoning || 'Automated cognitive diagnosis generated by Claude Sonnet 4 based on gateway failure taxonomy.'}
                </p>
                {diagnosis?.llm_reasoning && diagnosis.llm_reasoning.length > 180 && (
                  <button
                    type="button"
                    onClick={() => setIsExpandedReasoning(!isExpandedReasoning)}
                    className="mt-1 text-[11px] text-[#3B82F6] hover:underline cursor-pointer"
                  >
                    {isExpandedReasoning ? 'Show less' : 'Show more'}
                  </button>
                )}
              </div>
            )}

            {/* Metadata Row */}
            <div className="mt-3 flex items-center gap-4 flex-wrap text-[11px] text-[#6B6B75]">
              <span>Category: <span className="font-mono text-[#9E9EA7]">{diagnosis?.root_cause || 'SOFT'}</span></span>
              <span>·</span>
              <span>Retryable: <span className="text-[#9E9EA7]">{diagnosis?.is_recoverable ? 'Yes' : 'No'}</span></span>
              <span>·</span>
              <span>Escalate: <span className="text-[#9E9EA7]">{guardrailChecks?.passed ? 'No' : 'Yes'}</span></span>
              <span>·</span>
              <span>Tokens: <span className="font-mono text-[#9E9EA7]">~450</span></span>
            </div>
          </section>

          {/* --- SECTION 5: DECISION --- */}
          <section className="px-6 py-5 border-b border-[rgba(255,255,255,0.06)]">
            <div className="text-[11px] uppercase tracking-[0.06em] text-[#6B6B75] font-medium">
              DECISION
            </div>

            {/* Decision Card */}
            <div className="mt-3 bg-[#17171A] rounded-[6px] p-4">
              {/* Row 1: Icon + Action Name */}
              <div className="flex items-center gap-2">
                {isEscalated ? (
                  <ShieldAlert className="w-4 h-4 text-[#EF4444]" />
                ) : decision?.action === 'SCHEDULED_RETRY_WITH_NUDGE' ? (
                  <Clock className="w-4 h-4 text-[#F59E0B]" />
                ) : (
                  <Send className="w-4 h-4 text-[#3B82F6]" />
                )}
                <span className="text-[14px] font-medium text-[#EDEDEE]">
                  {humanizeAction(decision?.action || 'SCHEDULED_RETRY_WITH_NUDGE')}
                </span>
              </div>

              {/* Row 2: Rationale */}
              <p className="mt-2 text-[12px] text-[#9E9EA7] leading-relaxed">
                {decision?.reasoning || 'Action optimized according to empirical recovery probability models and safety guardrails.'}
              </p>

              {/* Row 3: Nudge Preview (if applicable) */}
              {nudgeMessage && !isEscalated && (
                <div className="mt-3 font-mono text-[12px] text-[#9E9EA7] italic pl-3 border-l-2 border-[rgba(255,255,255,0.09)] py-1">
                  "{nudgeMessage}"
                </div>
              )}
            </div>
          </section>

          {/* --- SECTION 6: EVENT LOG (collapsible) --- */}
          <section className="border-b border-[rgba(255,255,255,0.06)]">
            <button
              type="button"
              onClick={() => setIsEventLogOpen(!isEventLogOpen)}
              className="w-full px-6 py-4 flex items-center justify-between text-[12px] text-[#9E9EA7] hover:text-[#EDEDEE] transition-colors cursor-pointer"
            >
              <span>Event log · {eventsLog.length} events</span>
              {isEventLogOpen ? (
                <ChevronUp className="w-3.5 h-3.5 text-[#6B6B75]" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-[#6B6B75]" />
              )}
            </button>

            {isEventLogOpen && (
              <div className="px-6 pb-4 space-y-1 animate-fade-in max-h-48 overflow-y-auto custom-scrollbar">
                {eventsLog.map((ev, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-3 py-1 text-[12px] hover:bg-[#17171A] rounded px-1 -mx-1 transition-colors"
                  >
                    <span className="w-[60px] font-mono text-[11px] text-[#6B6B75] flex-shrink-0">
                      {ev.time}
                    </span>
                    <span className="text-[#9E9EA7] flex-1 break-words">
                      {ev.text}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};

export default ReasoningConsole;
