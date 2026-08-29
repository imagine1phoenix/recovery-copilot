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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[4px] select-none">
      <div className="w-full max-w-2xl max-h-[85vh] bg-[#111113] border border-[rgba(255,255,255,0.09)] rounded-[12px] shadow-2xl flex flex-col overflow-hidden animate-fade-in">
        {/* Header */}
        <div className="h-[56px] px-6 border-b border-[rgba(255,255,255,0.06)] flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <Clock className="w-4 h-4 text-[#3B82F6]" />
            <div className="flex items-center gap-2">
              <span className="text-[15px] font-medium text-[#EDEDEE]">
                Audit Lineage
              </span>
              <span className="text-[12px] font-mono text-[#9E9EA7]">
                {audit.transaction_id}
              </span>
              <span
                className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                  audit.outcome === 'RECOVERED'
                    ? 'text-[#10B981] bg-[#10B981]/10'
                    : audit.outcome === 'ESCALATED' || audit.decision.action === 'ESCALATE_TO_EXCEPTION'
                    ? 'text-[#EF4444] bg-[#EF4444]/10'
                    : 'text-[#9E9EA7] bg-[#17171A]'
                }`}
              >
                {audit.outcome}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowJson(!showJson)}
              className="h-8 px-2.5 rounded-[6px] text-[12px] text-[#9E9EA7] hover:text-[#EDEDEE] hover:bg-[#17171A] transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <FileCode className="w-3.5 h-3.5" />
              <span>{showJson ? 'Timeline' : 'JSON'}</span>
            </button>
            <button
              type="button"
              onClick={handleCopyJson}
              className="w-8 h-8 rounded flex items-center justify-center text-[#6B6B75] hover:text-[#EDEDEE] hover:bg-[#17171A] transition-colors cursor-pointer"
              title="Copy JSON payload"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#10B981]" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded flex items-center justify-center text-[#6B6B75] hover:text-[#EDEDEE] hover:bg-[#17171A] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
          {showJson ? (
            <pre className="p-4 rounded-[6px] bg-[#17171A] text-[#9E9EA7] font-mono text-[12px] overflow-x-auto border border-[rgba(255,255,255,0.06)] leading-relaxed">
              {JSON.stringify(audit, null, 2)}
            </pre>
          ) : (
            <div className="space-y-4 relative before:absolute before:left-3 before:top-2 before:bottom-2 before:w-[1px] before:bg-[rgba(255,255,255,0.06)]">
              {/* Event 1: Failure Detected */}
              <div className="relative pl-8">
                <div className="absolute left-3 top-1 -translate-x-1/2 w-2 h-2 rounded-full bg-[#EF4444]" />
                <div className="p-3.5 rounded-[6px] bg-[#17171A] border border-[rgba(255,255,255,0.06)] space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#6B6B75] uppercase tracking-[0.06em] font-medium">1. Gateway Ingest</span>
                    <span className="text-[#6B6B75] font-mono">{new Date(audit.timestamp).toLocaleTimeString()}</span>
                  </div>
                  <div className="text-[12px] font-mono text-[#9E9EA7] bg-[#111113] p-2 rounded break-words">
                    {audit.raw_gateway_message}
                  </div>
                </div>
              </div>

              {/* Event 2: Diagnosis */}
              <div className="relative pl-8">
                <div className="absolute left-3 top-1 -translate-x-1/2 w-2 h-2 rounded-full bg-[#3B82F6]" />
                <div className="p-3.5 rounded-[6px] bg-[#17171A] border border-[rgba(255,255,255,0.06)] space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#6B6B75] uppercase tracking-[0.06em] font-medium flex items-center gap-1.5">
                      <Brain className="w-3.5 h-3.5 text-[#3B82F6]" />
                      <span>2. Cognitive Diagnosis</span>
                    </span>
                    <span className="text-[#6B6B75]">
                      {Math.round(audit.diagnosis.confidence_score * 100)}% confidence
                    </span>
                  </div>
                  <div className="text-[13px] text-[#EDEDEE] font-medium">
                    {audit.diagnosis.root_cause}
                  </div>
                  <p className="text-[12px] text-[#9E9EA7] leading-relaxed">{audit.diagnosis.llm_reasoning}</p>
                </div>
              </div>

              {/* Event 3: Guardrail Check */}
              <div className="relative pl-8">
                <div
                  className={`absolute left-3 top-1 -translate-x-1/2 w-2 h-2 rounded-full ${
                    audit.guardrail_checks.passed ? 'bg-[#10B981]' : 'bg-[#EF4444]'
                  }`}
                />
                <div className="p-3.5 rounded-[6px] bg-[#17171A] border border-[rgba(255,255,255,0.06)] space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#6B6B75] uppercase tracking-[0.06em] font-medium flex items-center gap-1.5">
                      {audit.guardrail_checks.passed ? (
                        <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" />
                      ) : (
                        <ShieldAlert className="w-3.5 h-3.5 text-[#EF4444]" />
                      )}
                      <span>3. Guardrail Verification</span>
                    </span>
                    <span
                      className={`font-mono text-[11px] font-medium ${
                        audit.guardrail_checks.passed ? 'text-[#10B981]' : 'text-[#EF4444]'
                      }`}
                    >
                      {audit.guardrail_checks.passed ? 'PASSED' : 'REJECTED'}
                    </span>
                  </div>
                  {!audit.guardrail_checks.passed && audit.guardrail_checks.reason && (
                    <div className="text-[12px] text-[#EF4444] bg-[#EF4444]/10 p-2 rounded">
                      {audit.guardrail_checks.reason}
                    </div>
                  )}
                </div>
              </div>

              {/* Event 4: Strategy Decision */}
              <div className="relative pl-8">
                <div className="absolute left-3 top-1 -translate-x-1/2 w-2 h-2 rounded-full bg-[#3B82F6]" />
                <div className="p-3.5 rounded-[6px] bg-[#17171A] border border-[rgba(255,255,255,0.06)] space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#6B6B75] uppercase tracking-[0.06em] font-medium flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-[#3B82F6]" />
                      <span>4. Action Decision</span>
                    </span>
                    <span className="font-mono text-[11px] text-[#EDEDEE]">{audit.decision.action}</span>
                  </div>
                  <p className="text-[12px] text-[#9E9EA7] leading-relaxed">{audit.decision.reasoning}</p>
                </div>
              </div>

              {/* Event 5: Execution & Nudge */}
              {audit.payment_link_url && (
                <div className="relative pl-8">
                  <div className="absolute left-3 top-1 -translate-x-1/2 w-2 h-2 rounded-full bg-[#10B981]" />
                  <div className="p-3.5 rounded-[6px] bg-[#17171A] border border-[rgba(255,255,255,0.06)] space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#6B6B75] uppercase tracking-[0.06em] font-medium flex items-center gap-1.5">
                        <CreditCard className="w-3.5 h-3.5 text-[#10B981]" />
                        <span>5. Razorpay Execution</span>
                      </span>
                      <span className="font-mono text-[#6B6B75]">{audit.razorpay_action_ref}</span>
                    </div>

                    <a
                      href={audit.payment_link_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[12px] text-[#3B82F6] hover:underline font-mono"
                    >
                      <span>{audit.payment_link_url}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>

                    {audit.nudge_message_sent && (
                      <div className="p-2.5 rounded-[4px] bg-[#111113] border border-[rgba(255,255,255,0.06)] text-[12px] text-[#9E9EA7] space-y-1.5">
                        <div className="flex items-center justify-between text-[10px] text-[#6B6B75]">
                          <span>Nudge Dispatched:</span>
                          <div className="flex items-center gap-2">
                            {audit.whatsapp_deep_link && (
                              <a
                                href={audit.whatsapp_deep_link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[#10B981] hover:underline inline-flex items-center gap-1 font-medium"
                              >
                                <Share2 className="w-3 h-3" />
                                <span>WhatsApp</span>
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(audit.nudge_message_sent || '');
                                setCopiedNudge(true);
                                setTimeout(() => setCopiedNudge(false), 2000);
                              }}
                              className="text-[#6B6B75] hover:text-[#EDEDEE] inline-flex items-center gap-0.5 cursor-pointer"
                            >
                              {copiedNudge ? <Check className="w-3 h-3 text-[#10B981]" /> : <Copy className="w-3 h-3" />}
                              <span>{copiedNudge ? 'Copied' : 'Copy'}</span>
                            </button>
                          </div>
                        </div>
                        <p className="italic text-[#EDEDEE]">"{audit.nudge_message_sent}"</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Event 6: Final Outcome */}
              <div className="relative pl-8">
                <div
                  className={`absolute left-3 top-1 -translate-x-1/2 w-2 h-2 rounded-full ${
                    audit.outcome === 'RECOVERED'
                      ? 'bg-[#10B981]'
                      : audit.outcome === 'ESCALATED'
                      ? 'bg-[#EF4444]'
                      : 'bg-[#6B6B75]'
                  }`}
                />
                <div className="p-3.5 rounded-[6px] bg-[#17171A] border border-[rgba(255,255,255,0.06)] flex items-center justify-between">
                  <div>
                    <div className="text-[13px] font-medium text-[#EDEDEE]">6. Final Recovery Outcome</div>
                    <div className="text-[11px] text-[#6B6B75] mt-0.5">Empirical Simulation Completed</div>
                  </div>
                  <span
                    className={`text-[11px] font-mono font-medium px-2.5 py-1 rounded ${
                      audit.outcome === 'RECOVERED'
                        ? 'text-[#10B981] bg-[#10B981]/10'
                        : audit.outcome === 'ESCALATED'
                        ? 'text-[#EF4444] bg-[#EF4444]/10'
                        : 'text-[#9E9EA7] bg-[#111113]'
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

export default AuditTimeline;
