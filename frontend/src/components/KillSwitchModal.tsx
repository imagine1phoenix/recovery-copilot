import React, { useState } from 'react';
import {
  AlertOctagon,
  ShieldCheck,
  Power,
  X,
  Radio,
  Users,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import type { KillSwitchStatus } from '../types';

interface KillSwitchModalProps {
  isOpen: boolean;
  onClose: () => void;
  status: KillSwitchStatus | null;
  onToggle: (active: boolean, reason?: string) => Promise<void>;
  isToggling?: boolean;
}

export const KillSwitchModal: React.FC<KillSwitchModalProps> = ({
  isOpen,
  onClose,
  status,
  onToggle,
  isToggling = false,
}) => {
  const [reasonInput, setReasonInput] = useState('Safety evaluation / Ops intervention');
  const isActive = status?.is_active ?? false;

  if (!isOpen) return null;

  const handleAction = async () => {
    await onToggle(!isActive, reasonInput);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      <div
        className={`relative w-full max-w-2xl rounded-2xl bg-slate-950/95 border shadow-2xl overflow-hidden flex flex-col max-h-[90vh] ${
          isActive
            ? 'border-red-500/80 shadow-red-950/70'
            : 'border-slate-800 shadow-slate-950/90'
        }`}
      >
        {/* Top Emergency Indicator Bar */}
        <div
          className={`h-2 w-full ${
            isActive
              ? 'bg-gradient-to-r from-red-600 via-amber-500 to-red-600 animate-pulse'
              : 'bg-emerald-500'
          }`}
        />

        {/* Modal Header */}
        <div className="p-5 border-b border-slate-800/80 flex items-center justify-between bg-slate-900/90 flex-shrink-0">
          <div className="flex items-center space-x-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                isActive
                  ? 'bg-red-500/20 text-red-400 border border-red-500/40 animate-pulse'
                  : 'bg-slate-800 text-slate-300 border border-slate-700'
              }`}
            >
              <AlertOctagon className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="font-bold text-base text-slate-100">
                  Emergency Kill Switch (Human Override)
                </h3>
                <span
                  className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                    isActive
                      ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                      : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                  }`}
                >
                  {isActive ? '🚨 ACTIVE: OVERRIDE ENGAGED' : 'STANDBY (NORMAL OPS)'}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Layer 4 Statutory Safety & Fail-Safe Anomaly Interceptor
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-all cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto custom-scrollbar space-y-4 text-xs text-slate-300">
          {/* Main Status Hero Card */}
          <div
            className={`p-4 rounded-xl border space-y-3 ${
              isActive
                ? 'bg-red-950/30 border-red-500/50 text-red-200'
                : 'bg-slate-900/60 border-slate-800 text-slate-300'
            }`}
          >
            <div className="flex items-start justify-between">
              <div className="space-y-1">
                <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-slate-400">
                  System Operating Mode
                </span>
                <div className="text-sm font-bold flex items-center gap-2">
                  {isActive ? (
                    <>
                      <Radio className="w-4 h-4 text-red-400 animate-ping" />
                      <span className="text-red-400">
                        100% Traffic Rerouted to Human Exception Review
                      </span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      <span className="text-emerald-400">
                        Autonomous AI Execution Active (Guardrail Protected)
                      </span>
                    </>
                  )}
                </div>
              </div>

              {isActive && (
                <div className="text-right font-mono">
                  <span className="text-[10px] text-red-400/80 block uppercase">
                    Diverted Txns
                  </span>
                  <span className="text-xl font-black text-red-400">
                    {status?.diverted_count ?? 0}
                  </span>
                </div>
              )}
            </div>

            <p className="text-xs leading-relaxed opacity-90">
              {isActive
                ? 'The emergency kill switch has frozen all autonomous decisions. Zero automated WhatsApp, SMS, or Voice nudges can be sent. All transactions are logged and safely forwarded to human operations.'
                : 'Under normal operation, Recovery Copilot uses Claude Sonnet 4 to reason over unstructured gateway codes while enforcing strict deterministic guardrails (caps, cooldowns, 0 hard retries).'}
            </p>
          </div>

          {/* 4 Safety Guarantees Grid */}
          <div className="space-y-2">
            <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Safety Architecture & Fail-Safe Guarantees
            </h4>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800 space-y-1">
                <div className="flex items-center gap-1.5 text-blue-400 font-semibold text-[11px]">
                  <Power className="w-3.5 h-3.5" />
                  <span>1. Instant Zero-Nudge Halt</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-snug">
                  Immediate suspension of all customer-facing communications across WhatsApp, SMS, and Voice.
                </p>
              </div>

              <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800 space-y-1">
                <div className="flex items-center gap-1.5 text-amber-400 font-semibold text-[11px]">
                  <Users className="w-3.5 h-3.5" />
                  <span>2. Forced Human Routing</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-snug">
                  All transactions bypass autonomous recovery and are deposited into the Human Exception Queue.
                </p>
              </div>

              <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800 space-y-1">
                <div className="flex items-center gap-1.5 text-emerald-400 font-semibold text-[11px]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>3. DPDP Act Compliance</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-snug">
                  Complies with DPDP Act 2023 Sec 6(1) and RBI Fair Practices for consumer dispute protection.
                </p>
              </div>

              <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800 space-y-1">
                <div className="flex items-center gap-1.5 text-purple-400 font-semibold text-[11px]">
                  <Lock className="w-3.5 h-3.5" />
                  <span>4. Statutory Audit Trail</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-snug">
                  Every activation, deactivation, and diverted record is permanently logged for regulator inspection.
                </p>
              </div>
            </div>
          </div>

          {/* Operator Reason Input (Only when inactive) */}
          {!isActive && (
            <div className="space-y-1.5 p-3 rounded-lg bg-slate-900/40 border border-slate-800/80">
              <label className="text-[11px] font-semibold text-slate-400">
                Override Reason / Trigger Note:
              </label>
              <input
                type="text"
                value={reasonInput}
                onChange={(e) => setReasonInput(e.target.value)}
                placeholder="e.g. Unusual OTP timeout cluster, manual review required"
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-red-500 font-mono"
              />
            </div>
          )}
        </div>

        {/* Modal Footer Controls */}
        <div className="p-4 border-t border-slate-800/80 flex items-center justify-between bg-slate-900/95 flex-shrink-0">
          <div className="text-[11px] text-slate-500 font-mono">
            {isActive && status?.activated_at ? (
              <span>Engaged at {new Date(status.activated_at).toLocaleTimeString()} by {status.activated_by}</span>
            ) : (
              <span>Operator Role: Human Operations Lead</span>
            )}
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium text-xs transition-all cursor-pointer"
            >
              Close
            </button>

            <button
              onClick={handleAction}
              disabled={isToggling}
              id="confirm-kill-switch-btn"
              className={`px-4 py-2 rounded-lg font-bold text-xs flex items-center space-x-1.5 transition-all shadow-lg cursor-pointer disabled:opacity-50 ${
                isActive
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-emerald-950/50'
                  : 'bg-gradient-to-r from-red-600 via-red-500 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white shadow-red-950/50'
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              <span>
                {isToggling
                  ? 'Switching...'
                  : isActive
                  ? 'Disengage & Resume Autonomous Ops'
                  : 'ENGAGE EMERGENCY KILL SWITCH'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
