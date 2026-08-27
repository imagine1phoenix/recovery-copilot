import React from 'react';
import { AlertTriangle, X, ShieldAlert, ArrowRight } from 'lucide-react';
import type { AuditLog } from '../types';

interface ExceptionTableProps {
  isOpen: boolean;
  onClose: () => void;
  exceptions: AuditLog[];
  onSelectAudit: (audit: AuditLog) => void;
}

export const ExceptionTable: React.FC<ExceptionTableProps> = ({
  isOpen,
  onClose,
  exceptions,
  onSelectAudit,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-7xl max-h-[85vh] bg-slate-900 border-t border-slate-700 rounded-t-3xl shadow-2xl flex flex-col overflow-hidden animate-slide-up">
        {/* Header */}
        <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-950/80">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-base font-bold text-slate-100">Human Exception Queue</h3>
                <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-full bg-red-500/20 text-red-300 border border-red-500/30">
                  {exceptions.length} Cases Blocked by Guardrails
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Hard declines and safety cap rejections automatically withheld from auto-retrying to protect merchant reputation.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 transition-all border border-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Table Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {exceptions.length === 0 ? (
            <div className="text-center py-16 text-slate-500 space-y-2">
              <AlertTriangle className="w-8 h-8 mx-auto opacity-40 text-slate-400" />
              <p className="text-sm font-medium text-slate-300">No Escalated Exceptions Found</p>
              <p className="text-xs text-slate-500">Run the batch pipeline to process transactions through the Guardrail Engine.</p>
            </div>
          ) : (
            <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-950/40">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="bg-slate-900/90 text-[11px] font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Transaction ID</th>
                    <th className="py-3 px-4">Diagnosis & Root Cause</th>
                    <th className="py-3 px-4">Gateway Error</th>
                    <th className="py-3 px-4">Guardrail Breach Reason</th>
                    <th className="py-3 px-4">Recommended Merchant Action</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-sans">
                  {exceptions.map((exc) => {
                    const isHard = !exc.guardrail_checks.checks?.not_hard_decline;
                    const isRetryExceeded = !exc.guardrail_checks.checks?.retry_count_ok;

                    return (
                      <tr key={exc.transaction_id} className="hover:bg-slate-800/30 transition-colors">
                        <td className="py-3.5 px-4 font-mono font-semibold text-blue-400 whitespace-nowrap">
                          {exc.transaction_id}
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="space-y-1">
                            <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-red-500/10 text-red-300 border border-red-500/20">
                              {exc.diagnosis.root_cause}
                            </span>
                            <div className="text-[10px] text-slate-500">
                              Confidence: {(exc.diagnosis.confidence_score * 100).toFixed(0)}%
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 max-w-xs">
                          <div className="font-mono text-[11px] text-amber-300/80 bg-slate-900/80 p-1.5 rounded border border-slate-800 truncate">
                            {exc.raw_gateway_message}
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <span className="inline-flex items-center text-xs text-red-400 font-medium">
                            <AlertTriangle className="w-3.5 h-3.5 mr-1 text-red-400 flex-shrink-0" />
                            {exc.guardrail_checks.reason || 'Hard decline never retried'}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 text-slate-400">
                          {isHard
                            ? 'Flag card for security; request customer to supply a different payment instrument.'
                            : isRetryExceeded
                            ? 'Max retries (3) reached. Contact customer support via manual outreach.'
                            : 'Review manual authorization.'}
                        </td>

                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <button
                            onClick={() => onSelectAudit(exc)}
                            className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border border-blue-500/30 text-xs font-semibold transition-all"
                          >
                            <span>Inspect Audit</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
