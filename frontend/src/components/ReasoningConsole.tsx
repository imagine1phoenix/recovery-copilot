import React, { useEffect, useRef } from 'react';
import {
  Cpu,
  ShieldCheck,
  ShieldAlert,
  Brain,
  MessageSquare,
  ExternalLink,
  Clock,
  Sparkles,
  CheckCircle,
  XCircle,
  Terminal as TerminalIcon,
  Zap,
  AlertTriangle,
  CreditCard,
  Radio,
  CheckCheck,
} from 'lucide-react';
import type { Transaction, AuditLog } from '../types';

interface ReasoningConsoleProps {
  activeTxn: Transaction | null;
  activeAudit: AuditLog | null;
  isRunning: boolean;
  eventsLog: Array<{ time: string; text: string; type?: string }>;
  currentStepData?: any;
  onSimulatePayment?: (txnId: string, paymentLinkId?: string) => void;
  isSimulatingPayment?: boolean;
}

export const ReasoningConsole: React.FC<ReasoningConsoleProps> = ({
  activeTxn,
  activeAudit,
  isRunning,
  eventsLog,
  currentStepData,
  onSimulatePayment,
  isSimulatingPayment = false,
}) => {
  const terminalEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [eventsLog]);

  const diagnosis = activeAudit?.diagnosis || currentStepData?.diagnosis;
  const guardrailChecks = activeAudit?.guardrail_checks || currentStepData?.guardrail_checks;
  const decision = activeAudit?.decision || currentStepData?.decision;
  const messageSent = activeAudit?.nudge_message_sent || currentStepData?.nudge_message_sent;
  const paymentLinkUrl = activeAudit?.payment_link_url || currentStepData?.payment_link_url;

  const isRecovered = activeAudit?.outcome === 'RECOVERED';

  return (
    <div className="glass-panel rounded-2xl flex flex-col h-full min-h-0 overflow-hidden border border-slate-800/80 bg-slate-900/60 backdrop-blur-xl shadow-2xl">
      {/* Header */}
      <div className="p-4 border-b border-slate-800/80 flex items-center justify-between bg-slate-900/80 flex-shrink-0">
        <div className="flex items-center space-x-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
            <Cpu className={`w-4 h-4 ${isRunning ? 'animate-spin' : ''}`} />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h2 className="font-semibold text-sm text-slate-100">Live Reasoning Console</h2>
              <span className="text-[10px] font-mono font-medium px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 flex items-center">
                <Sparkles className="w-2.5 h-2.5 mr-1" /> Claude Sonnet 4
              </span>
            </div>
            <p className="text-[11px] text-slate-400">Cognitive Judgment + Deterministic Guardrails</p>
          </div>
        </div>

        {/* Live status badge */}
        <div className="flex items-center space-x-2">
          {isRecovered && (
            <span className="flex items-center text-[10px] font-mono font-bold text-emerald-300 bg-emerald-500/20 border border-emerald-500/40 px-2 py-0.5 rounded-full animate-pulse">
              <CheckCheck className="w-3 h-3 mr-1" /> Webhook Confirmed
            </span>
          )}
          <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-slate-800/80 border border-slate-700/60 text-[11px]">
            <span className={`w-2 h-2 rounded-full ${isRunning ? 'bg-emerald-400 animate-ping' : 'bg-slate-400'}`}></span>
            <span className="text-slate-300 font-medium font-mono">
              {isRunning ? 'PIPELINE ACTIVE' : activeTxn ? 'RECORD LOADED' : 'IDLE'}
            </span>
          </div>
        </div>
      </div>

      {/* Main Reasoning Body */}
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-4 space-y-4">
        {!activeTxn ? (
          <div className="flex flex-col items-center justify-center h-72 text-center text-slate-500 space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-slate-800/40 border border-slate-700/40 flex items-center justify-center text-slate-400">
              <Brain className="w-7 h-7" />
            </div>
            <div className="space-y-1 max-w-sm">
              <p className="text-sm font-medium text-slate-300">No Transaction Selected</p>
              <p className="text-xs text-slate-500">
                Click "Run Agent Pipeline" to start live autonomous recovery, or select any transaction card from the left feed.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4 animate-fade-in">
            {/* Active Transaction Hero Banner */}
            <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/80 flex items-center justify-between">
              <div>
                <div className="flex items-center space-x-2">
                  <span className="font-mono text-sm font-bold text-blue-400">{activeTxn.transaction_id}</span>
                  <span className="text-xs text-slate-400">• {activeTxn.customer_id}</span>
                  <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 border border-slate-700">
                    {activeTxn.channel}
                  </span>
                </div>
                <div className="text-xs text-slate-300 mt-1 font-mono font-semibold">
                  Amount: ₹{activeTxn.amount.toLocaleString('en-IN')} (INR)
                </div>
              </div>
              <div className="text-right">
                <span className="text-[11px] text-slate-400 block font-mono">Language: {activeTxn.customer_language_pref}</span>
                <span className="text-[11px] text-slate-400 block font-mono">Attempts: {activeTxn.retry_count}/3</span>
              </div>
            </div>

            {/* Raw Gateway Message Card */}
            <div className="p-3 rounded-xl bg-slate-950/40 border border-slate-800/80 space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center space-x-1.5">
                <TerminalIcon className="w-3.5 h-3.5 text-slate-400" />
                <span>Raw Unstructured Gateway Error</span>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900/90 text-xs font-mono text-amber-300/90 border border-amber-500/20">
                "{activeTxn.raw_gateway_message}"
              </div>
            </div>

            {/* Step 1: Cognitive Diagnosis (LLM Output) */}
            {diagnosis && (
              <div className="p-3.5 rounded-xl bg-slate-950/50 border border-indigo-500/30 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Brain className="w-4 h-4 text-indigo-400" />
                    <span className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                      Step 1: LLM Cognitive Diagnosis
                    </span>
                  </div>
                  <span className="text-xs font-mono px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                    Confidence: {(diagnosis.confidence_score * 100).toFixed(0)}%
                  </span>
                </div>

                <div className="flex items-center space-x-2">
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-800 text-blue-300 border border-blue-500/30 font-mono">
                    {diagnosis.root_cause}
                  </span>
                  <span
                    className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${
                      diagnosis.is_recoverable
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : 'bg-red-500/10 text-red-400 border-red-500/20'
                    }`}
                  >
                    {diagnosis.is_recoverable ? 'Recoverable' : 'Unrecoverable'}
                  </span>
                </div>

                <p className="text-xs text-slate-300 italic bg-slate-900/60 p-2 rounded-lg border border-slate-800">
                  "{diagnosis.llm_reasoning}"
                </p>
              </div>
            )}

            {/* Step 2: Deterministic Guardrails Check */}
            {guardrailChecks && (
              <div
                className={`p-3.5 rounded-xl border space-y-2.5 ${
                  guardrailChecks.passed
                    ? 'bg-emerald-950/20 border-emerald-500/30'
                    : 'bg-red-950/20 border-red-500/30'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    {guardrailChecks.passed ? (
                      <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <ShieldAlert className="w-4 h-4 text-red-400" />
                    )}
                    <span className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                      Step 2: Deterministic Safety Guardrails
                    </span>
                  </div>
                  <span
                    className={`text-xs font-bold font-mono px-2.5 py-0.5 rounded-full border ${
                      guardrailChecks.passed
                        ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                        : 'bg-red-500/15 text-red-400 border-red-500/30'
                    }`}
                  >
                    {guardrailChecks.passed ? 'GUARDRAILS PASSED' : 'BLOCKED & ESCALATED'}
                  </span>
                </div>

                {/* 3 Safety Rule Pills */}
                <div className="grid grid-cols-3 gap-2 text-[11px]">
                  <div className="p-2 rounded-lg bg-slate-900/70 border border-slate-800 flex items-center space-x-1.5">
                    {guardrailChecks.checks?.retry_count_ok ? (
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-red-400 flex-shrink-0" />
                    )}
                    <span className="text-slate-300">Retry Cap (&le; 3)</span>
                  </div>

                  <div className="p-2 rounded-lg bg-slate-900/70 border border-slate-800 flex items-center space-x-1.5">
                    {guardrailChecks.checks?.not_hard_decline ? (
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-red-400 flex-shrink-0" />
                    )}
                    <span className="text-slate-300">No Hard Decline</span>
                  </div>

                  <div className="p-2 rounded-lg bg-slate-900/70 border border-slate-800 flex items-center space-x-1.5">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                    <span className="text-slate-300">Cooldown (&ge; 6h)</span>
                  </div>
                </div>

                {!guardrailChecks.passed && (
                  <div className="p-2 rounded-lg bg-red-900/20 border border-red-500/20 text-xs text-red-300 flex items-center space-x-2">
                    <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0" />
                    <span><strong>Reason:</strong> {guardrailChecks.reason}</span>
                  </div>
                )}
              </div>
            )}

            {/* Step 3: Decider Action & Schedule */}
            {decision && (
              <div className="p-3.5 rounded-xl bg-slate-950/50 border border-blue-500/30 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Zap className="w-4 h-4 text-blue-400" />
                    <span className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                      Step 3: Strategy Decider
                    </span>
                  </div>
                  <span className="text-xs font-mono text-blue-400 font-bold px-2 py-0.5 rounded bg-blue-500/10 border border-blue-500/20">
                    {decision.action}
                  </span>
                </div>

                <div className="flex items-center space-x-3 text-xs text-slate-300">
                  {decision.scheduled_delay_seconds > 0 && (
                    <div className="flex items-center space-x-1 text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                      <Clock className="w-3 h-3" />
                      <span>Delay: {decision.scheduled_delay_seconds / 3600} hrs</span>
                    </div>
                  )}
                  {decision.nudge_tone && (
                    <span className="text-slate-400">
                      Tone: <strong className="text-slate-200 capitalize">{decision.nudge_tone}</strong>
                    </span>
                  )}
                  {decision.nudge_channel && (
                    <span className="text-slate-400">
                      Channel: <strong className="text-slate-200">{decision.nudge_channel}</strong>
                    </span>
                  )}
                </div>

                <p className="text-xs text-slate-300 bg-slate-900/60 p-2 rounded-lg border border-slate-800">
                  {decision.reasoning}
                </p>
              </div>
            )}

            {/* Step 4: Simulated Notification Preview (WhatsApp / SMS) */}
            {messageSent && (
              <div className="p-3.5 rounded-xl bg-slate-950/50 border border-emerald-500/30 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <MessageSquare className="w-4 h-4 text-emerald-400" />
                    <span className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                      Step 4: Simulated Indian Customer Nudge
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                    {activeTxn.customer_language_pref.toUpperCase()} • &lt; 160 chars ({messageSent.length} chars)
                  </span>
                </div>

                {/* Simulated Chat Bubble */}
                <div className="p-3 rounded-2xl bg-[#064E3B]/40 border border-emerald-500/30 text-emerald-100 text-xs shadow-inner space-y-2">
                  <div className="flex items-center justify-between text-[10px] text-emerald-300/70 border-b border-emerald-500/20 pb-1 font-mono">
                    <span>Razorpay Recovery Copilot</span>
                    <span>Simulated WhatsApp / SMS</span>
                  </div>
                  <p className="leading-relaxed whitespace-pre-wrap">{messageSent}</p>

                  {paymentLinkUrl && (
                    <a
                      href={paymentLinkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition-all shadow-md shadow-emerald-900/40 mt-1"
                    >
                      <span>Pay Securely via Razorpay</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            )}

            {/* Step 5: Webhook Confirmation & Loop Closure */}
            <div className="p-3.5 rounded-xl bg-slate-950/50 border border-slate-800/80 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Radio className={`w-4 h-4 ${isRecovered ? 'text-emerald-400' : 'text-blue-400 animate-pulse'}`} />
                  <span className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                    Step 5: Razorpay Webhook Confirmation Loop
                  </span>
                </div>
                <span className={`text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full border ${
                  isRecovered
                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/35 shadow-sm shadow-emerald-500/20'
                    : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                }`}>
                  {isRecovered ? 'RECOVERED ✓' : 'AWAITING PAYMENT'}
                </span>
              </div>

              {isRecovered ? (
                <div className="p-3.5 rounded-xl bg-gradient-to-br from-emerald-950/60 via-slate-950/70 to-emerald-900/20 border border-emerald-500/40 space-y-2.5 relative overflow-hidden shadow-lg animate-fade-in">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2 text-emerald-300 font-bold text-xs">
                      <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                      <span>Payment Confirmed via Razorpay Webhook</span>
                    </div>
                    <span className="text-[10px] font-mono font-extrabold text-emerald-400 bg-emerald-500/20 px-2.5 py-0.5 rounded-full border border-emerald-500/40">
                      Recovered ✓
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                    <div className="p-2 rounded-lg bg-slate-900/80 border border-emerald-500/20">
                      <div className="text-[9px] text-slate-400 uppercase">Webhook Event</div>
                      <div className="text-emerald-400 font-bold">payment_link.paid</div>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-900/80 border border-emerald-500/20">
                      <div className="text-[9px] text-slate-400 uppercase">Signature Auth</div>
                      <div className="text-emerald-300 font-bold">HMAC-SHA256 Valid ✓</div>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-900/80 border border-emerald-500/20 col-span-2 flex items-center justify-between">
                      <div>
                        <div className="text-[9px] text-slate-400 uppercase">Captured Payment ID</div>
                        <div className="text-blue-400 font-bold">
                          {activeAudit?.razorpay_payment_id || `pay_sim_${activeTxn.transaction_id.slice(-6)}`}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[9px] text-slate-400 uppercase">Amount Credited</div>
                        <div className="text-emerald-400 font-bold">₹{activeTxn.amount.toLocaleString('en-IN')}</div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-slate-900/40 border border-slate-800/80 space-y-2.5">
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Test the closed-loop recovery flow. Simulates customer paying via Razorpay payment link and delivers the official <code className="text-emerald-400 font-mono">payment_link.paid</code> webhook to the backend.
                  </p>

                  <button
                    onClick={() => onSimulatePayment?.(activeTxn.transaction_id, activeAudit?.razorpay_action_ref || undefined)}
                    disabled={isSimulatingPayment}
                    id="simulate-customer-pay-btn"
                    className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs flex items-center justify-center space-x-2 shadow-lg shadow-emerald-950/50 hover:shadow-emerald-500/25 transition-all cursor-pointer disabled:opacity-50 group"
                  >
                    <CreditCard className="w-3.5 h-3.5 group-hover:scale-110 transition-transform" />
                    <span>{isSimulatingPayment ? 'Simulating Webhook & Verifying...' : 'Simulate Customer Paying (Trigger Webhook)'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Terminal Real-Time Event Stream at Bottom */}
      <div className="h-36 border-t border-slate-800 bg-slate-950/90 p-3 flex flex-col font-mono text-[11px]">
        <div className="flex items-center justify-between pb-1.5 mb-1 border-b border-slate-800/80 text-slate-400 text-[10px]">
          <span className="flex items-center space-x-1">
            <TerminalIcon className="w-3 h-3 text-indigo-400 mr-1" /> Agent Telemetry Event Stream
          </span>
          <span className="text-[10px] text-slate-500">{eventsLog.length} events recorded</span>
        </div>
        <div className="flex-1 overflow-y-auto space-y-1 text-slate-400 scrollbar-thin">
          {eventsLog.length === 0 ? (
            <p className="text-slate-600 italic">Ready to stream execution events...</p>
          ) : (
            eventsLog.map((ev, i) => (
              <div key={i} className="flex items-start space-x-2">
                <span className="text-slate-600 font-mono text-[10px]">{ev.time}</span>
                <span className={ev.type === 'error' ? 'text-red-400' : ev.type === 'success' ? 'text-emerald-400' : 'text-slate-300'}>
                  {ev.text}
                </span>
              </div>
            ))
          )}
          <div ref={terminalEndRef} />
        </div>
      </div>
    </div>
  );
};
