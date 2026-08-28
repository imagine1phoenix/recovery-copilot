import React from 'react';
import {
  X,
  ShieldCheck,
  Lock,
  Radio,
  FileCheck,
  Scale,
  CreditCard,
  CheckCircle,
} from 'lucide-react';

interface ComplianceModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ComplianceModal: React.FC<ComplianceModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 w-full max-w-4xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-fade-in">
        {/* Header */}
        <div className="p-5 border-b border-slate-800/80 bg-slate-950/60 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-base font-bold text-slate-100">
                  Regulatory Compliance & Data Protection Framework
                </h2>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  Verified Audit
                </span>
              </div>
              <p className="text-xs text-slate-400">
                DPDP Act 2023 · TRAI DLT TCCCPR · RBI Tokenization Guidelines (RBI/2021-22/96)
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 transition-all border border-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar text-xs leading-relaxed text-slate-300">
          {/* Grid of 4 Core Statutes */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* 1. DPDP Act 2023 */}
            <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2 text-emerald-400 font-bold text-sm">
                  <Lock className="w-4 h-4" />
                  <span>DPDP Act 2023 (Data Privacy)</span>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                  Enforced
                </span>
              </div>
              <p className="text-slate-400 text-[11px]">
                Complies with MeitY digital personal data protection mandates for Indian fintech:
              </p>
              <ul className="space-y-1.5 text-[11px]">
                <li className="flex items-start gap-1.5">
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0 mt-0.5" />
                  <span><strong>PII Masking:</strong> Customer phone numbers and identifiers tokenized in telemetry.</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0 mt-0.5" />
                  <span><strong>Purpose Limitation:</strong> Contact info processed solely for customer-initiated recovery.</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0 mt-0.5" />
                  <span><strong>Opt-Out Tracking:</strong> Inbound 'STOP' / 'CANCEL' automatically halts all dunning sequences.</span>
                </li>
              </ul>
            </div>

            {/* 2. TRAI DLT Guidelines */}
            <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2 text-blue-400 font-bold text-sm">
                  <Radio className="w-4 h-4" />
                  <span>TRAI DLT (TCCCPR 2018)</span>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-500/10 text-blue-300 border border-blue-500/20">
                  Whitelisted
                </span>
              </div>
              <p className="text-slate-400 text-[11px]">
                Registered telecom distributed ledger entities & approved templates:
              </p>
              <ul className="space-y-1.5 text-[11px]">
                <li className="flex items-start gap-1.5">
                  <CheckCircle className="w-3.5 h-3.5 text-blue-400 flex-shrink-0 mt-0.5" />
                  <span><strong>Header IDs:</strong> Approved transactional sender codes (`RZPREV`, `PAYRCP`).</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <CheckCircle className="w-3.5 h-3.5 text-blue-400 flex-shrink-0 mt-0.5" />
                  <span><strong>Template IDs:</strong> Bound to pre-registered DLT templates with dynamic variables ({'"{#var#}"'}).</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <CheckCircle className="w-3.5 h-3.5 text-blue-400 flex-shrink-0 mt-0.5" />
                  <span><strong>Length Enforced:</strong> Strictly &le; 160 chars single-part GSM 7-bit limits.</span>
                </li>
              </ul>
            </div>

            {/* 3. RBI Card-on-File Tokenization */}
            <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2 text-indigo-400 font-bold text-sm">
                  <CreditCard className="w-4 h-4" />
                  <span>RBI Tokenization (RBI/2021-22/96)</span>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
                  Compliant
                </span>
              </div>
              <p className="text-slate-400 text-[11px]">
                Card network tokenization and recurring e-mandate protection:
              </p>
              <ul className="space-y-1.5 text-[11px]">
                <li className="flex items-start gap-1.5">
                  <CheckCircle className="w-3.5 h-3.5 text-indigo-400 flex-shrink-0 mt-0.5" />
                  <span><strong>Zero Raw PAN:</strong> 16-digit card numbers and CVVs are never logged or stored.</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <CheckCircle className="w-3.5 h-3.5 text-indigo-400 flex-shrink-0 mt-0.5" />
                  <span><strong>Network Tokens:</strong> Subscriptions invoke secure network token cryptograms.</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <CheckCircle className="w-3.5 h-3.5 text-indigo-400 flex-shrink-0 mt-0.5" />
                  <span><strong>Pre-Debit 24h Notices:</strong> e-Mandates comply with RBI circular on SI notifications.</span>
                </li>
              </ul>
            </div>

            {/* 4. Anti-Harassment & Fair Dunning */}
            <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2 text-amber-400 font-bold text-sm">
                  <Scale className="w-4 h-4" />
                  <span>Fair Dunning & Anti-Harassment</span>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20">
                  Deterministic
                </span>
              </div>
              <p className="text-slate-400 text-[11px]">
                Deterministic Python rules preventing predatory recovery practices:
              </p>
              <ul className="space-y-1.5 text-[11px]">
                <li className="flex items-start gap-1.5">
                  <CheckCircle className="w-3.5 h-3.5 text-amber-400 flex-shrink-0 mt-0.5" />
                  <span><strong>Max 3 Retries:</strong> Hard limit across order lifecycle (zero infinite retry loops).</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <CheckCircle className="w-3.5 h-3.5 text-amber-400 flex-shrink-0 mt-0.5" />
                  <span><strong>6-Hour Cooldown:</strong> Enforces temporal cooloff between consecutive nudges.</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <CheckCircle className="w-3.5 h-3.5 text-amber-400 flex-shrink-0 mt-0.5" />
                  <span><strong>09:00–19:00 Curfew:</strong> Nudges restricted to daytime commercial hours.</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Statutory Financial Audit Trail */}
          <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2 font-mono text-[11px]">
            <div className="flex items-center justify-between text-slate-200 font-bold">
              <div className="flex items-center gap-2">
                <FileCheck className="w-4 h-4 text-emerald-400" />
                <span>Statutory Financial Audit Trail Lineage</span>
              </div>
              <span className="text-emerald-400 text-[10px]">ISO 27001 / SOC 2 Type II</span>
            </div>
            <p className="text-slate-400 text-[11px] font-sans">
              Every decision, LLM diagnosis, guardrail checksum, webhook receipt (`HMAC-SHA256`), and payment reference is cryptographically logged with immutable UTC timestamps for financial auditing.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-950 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
          <span className="font-mono text-[11px] text-slate-500">
            Reference: COMPLIANCE.md · Razorpay Buildathon 2026
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
          >
            Close Framework
          </button>
        </div>
      </div>
    </div>
  );
};
