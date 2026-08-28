import React, { useState } from 'react';
import {
  X,
  Clock,
  Brain,
  ShieldCheck,
  ShieldAlert,
  Zap,
  Copy,
  Check,
  ExternalLink,
  CreditCard,
  FileCode,
  Share2,
  PhoneCall,
} from 'lucide-react';
import type { AuditLog, Transaction } from '../types';

interface AuditTimelineProps {
  audit: AuditLog | null;
  transaction?: Transaction | null;
  onClose: () => void;
}

export const AuditTimeline: React.FC<AuditTimelineProps> = ({ audit, onClose }) => {
  const [copied, setCopied] = useState(false);
  const [showJson, setShowJson] = useState(false);
  const [copiedNudge, setCopiedNudge] = useState(false);

  if (!audit) return null;

  const handleCopyJson = () => {
    navigator.clipboard.writeText(JSON.stringify(audit, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fade-in">
      <div className="w-full max-w-3xl max-h-[90vh] bg-slate-900 border border-slate-700 rounded-3xl shadow-2xl flex flex-col overflow-hidden animate-scale-in">
        {/* Header */}
        <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-950/80">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/30 flex items-center justify-center text-blue-400">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-base font-bold text-slate-100">Audit Trail</h3>
                <span className="text-xs font-mono font-bold text-blue-400 bg-blue-500/10 px-2.5 py-0.5 rounded-full border border-blue-500/20">
                  {audit.transaction_id}
                </span>
                <span
                  className={`text-xs font-mono font-bold px-2 py-0.5 rounded-full border ${
                    audit.outcome === 'RECOVERED'
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                      : audit.outcome === 'ESCALATED' || audit.decision.action === 'ESCALATE_TO_EXCEPTION'
                      ? 'bg-red-500/20 text-red-300 border-red-500/30'
                      : 'bg-slate-800 text-slate-300 border-slate-700'
                  }`}
                >
                  {audit.outcome}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Timestamp: {new Date(audit.timestamp).toLocaleString()} • Immutable decision lineage
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => setShowJson(!showJson)}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition-all border border-slate-700 flex items-center space-x-1.5"
            >
              <FileCode className="w-3.5 h-3.5" />
              <span>{showJson ? 'Timeline' : 'JSON'}</span>
            </button>
            <button
              onClick={handleCopyJson}
              className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs transition-all border border-slate-700"
              title="Copy JSON Payload"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 transition-all border border-slate-700"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {showJson ? (
            <pre className="p-4 rounded-xl bg-slate-950 text-emerald-400 font-mono text-xs overflow-x-auto border border-slate-800 leading-relaxed">
              {JSON.stringify(audit, null, 2)}
            </pre>
          ) : (
            <div className="space-y-6 relative before:absolute before:left-4 before:top-3 before:bottom-3 before:w-0.5 before:bg-slate-800">
              {/* Event 1: Initial Failure */}
              <div className="relative pl-10">
                <div className="absolute left-2.5 top-1 -translate-x-1/2 w-4 h-4 rounded-full bg-red-500 border-4 border-slate-900"></div>
                <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-200">1. Payment Failure Detected</span>
                    <span className="text-[11px] text-slate-500 font-mono">Gateway Ingest</span>
                  </div>
                  <div className="text-xs font-mono text-amber-300 bg-slate-900/80 p-2 rounded border border-slate-800">
                    "{audit.raw_gateway_message}"
                  </div>
                </div>
              </div>

              {/* Event 2: Diagnosis */}
              <div className="relative pl-10">
                <div className="absolute left-2.5 top-1 -translate-x-1/2 w-4 h-4 rounded-full bg-indigo-500 border-4 border-slate-900"></div>
                <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-200 flex items-center space-x-1.5">
                      <Brain className="w-3.5 h-3.5 text-indigo-400" />
                      <span>2. LLM Cognitive Diagnosis</span>
                    </span>
                    <span className="text-[11px] font-mono text-indigo-300">
                      Confidence: {(audit.diagnosis.confidence_score * 100).toFixed(0)}%
                    </span>
                  </div>
                  <div className="text-xs text-blue-300 font-mono font-semibold">
                    {audit.diagnosis.root_cause} • {audit.diagnosis.is_recoverable ? 'Recoverable' : 'Unrecoverable'}
                  </div>
                  <p className="text-xs text-slate-400 italic">"{audit.diagnosis.llm_reasoning}"</p>
                </div>
              </div>

              {/* Event 3: Guardrail Check */}
              <div className="relative pl-10">
                <div
                  className={`absolute left-2.5 top-1 -translate-x-1/2 w-4 h-4 rounded-full border-4 border-slate-900 ${
                    audit.guardrail_checks.passed ? 'bg-emerald-500' : 'bg-red-500'
                  }`}
                ></div>
                <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-200 flex items-center space-x-1.5">
                      {audit.guardrail_checks.passed ? (
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
                      )}
                      <span>3. Deterministic Guardrail Check</span>
                    </span>
                    <span
                      className={`text-[11px] font-mono font-bold ${
                        audit.guardrail_checks.passed ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {audit.guardrail_checks.passed ? 'PASSED' : 'REJECTED'}
                    </span>
                  </div>
                  {!audit.guardrail_checks.passed && (
                    <div className="text-xs text-red-300 bg-red-950/40 p-2 rounded border border-red-500/20">
                      <strong>Rejection Reason:</strong> {audit.guardrail_checks.reason}
                    </div>
                  )}
                </div>
              </div>

              {/* Event 4: Strategy Decision */}
              <div className="relative pl-10">
                <div className="absolute left-2.5 top-1 -translate-x-1/2 w-4 h-4 rounded-full bg-blue-500 border-4 border-slate-900"></div>
                <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-200 flex items-center space-x-1.5">
                      <Zap className="w-3.5 h-3.5 text-blue-400" />
                      <span>4. Action Decision</span>
                    </span>
                    <span className="text-[11px] font-mono text-blue-400 font-bold">{audit.decision.action}</span>
                  </div>
                  <p className="text-xs text-slate-300">{audit.decision.reasoning}</p>
                </div>
              </div>

              {/* Event 5: Razorpay Execution & Nudge */}
              {audit.payment_link_url && (
                <div className="relative pl-10">
                  <div className="absolute left-2.5 top-1 -translate-x-1/2 w-4 h-4 rounded-full bg-emerald-500 border-4 border-slate-900"></div>
                  <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-200 flex items-center space-x-1.5">
                        <CreditCard className="w-3.5 h-3.5 text-emerald-400" />
                        <span>5. Razorpay Execution</span>
                      </span>
                      <span className="text-[11px] font-mono text-slate-400">{audit.razorpay_action_ref}</span>
                    </div>

                    <div className="flex items-center space-x-2">
                      <a
                        href={audit.payment_link_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center space-x-1 text-xs text-blue-400 hover:text-blue-300 font-mono underline"
                      >
                        <span>{audit.payment_link_url}</span>
                        <ExternalLink className="w-3 h-3 ml-0.5 inline" />
                      </a>
                    </div>

                    {audit.nudge_message_sent && (
                      <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-200 space-y-2">
                        <div className="flex items-center justify-between text-[10px] text-slate-400 font-medium">
                          <span>Customer Nudge Dispatched:</span>
                          <div className="flex items-center gap-2">
                            {audit.whatsapp_deep_link && (
                              <a
                                href={audit.whatsapp_deep_link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[#25D366] hover:underline inline-flex items-center gap-1 font-bold"
                              >
                                <Share2 className="w-3 h-3" />
                                <span>wa.me</span>
                              </a>
                            )}
                            <button
                              onClick={() => {
                                navigator.clipboard.writeText(audit.nudge_message_sent || '');
                                setCopiedNudge(true);
                                setTimeout(() => setCopiedNudge(false), 2000);
                              }}
                              className="text-slate-400 hover:text-slate-200 inline-flex items-center gap-0.5 cursor-pointer"
                            >
                              {copiedNudge ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                              <span>{copiedNudge ? 'Copied' : 'Copy'}</span>
                            </button>
                          </div>
                        </div>
                        <p className="italic font-sans text-emerald-300/90">"{audit.nudge_message_sent}"</p>
                      </div>
                    )}

                    {audit.voice_script && (
                      <div className="p-2.5 rounded-lg bg-indigo-950/40 border border-indigo-500/20 text-xs text-indigo-200 space-y-1">
                        <div className="text-[10px] text-indigo-400 font-bold uppercase tracking-wider flex items-center gap-1">
                          <PhoneCall className="w-3 h-3" />
                          <span>Hinglish Voice Recovery Script</span>
                        </div>
                        <p className="italic font-sans text-slate-300">"{audit.voice_script}"</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Event 6: Final Outcome */}
              <div className="relative pl-10">
                <div
                  className={`absolute left-2.5 top-1 -translate-x-1/2 w-4 h-4 rounded-full border-4 border-slate-900 ${
                    audit.outcome === 'RECOVERED'
                      ? 'bg-emerald-400'
                      : audit.outcome === 'ESCALATED'
                      ? 'bg-red-400'
                      : 'bg-slate-400'
                  }`}
                ></div>
                <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-slate-100">6. Final Recovery Outcome</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">Empirical Simulation Completed</div>
                  </div>
                  <span
                    className={`text-xs font-bold font-mono px-3 py-1 rounded-full border ${
                      audit.outcome === 'RECOVERED'
                        ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                        : audit.outcome === 'ESCALATED'
                        ? 'bg-red-500/20 text-red-400 border-red-500/30'
                        : 'bg-slate-800 text-slate-300 border-slate-700'
                    }`}
                  >
                    {audit.outcome}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
