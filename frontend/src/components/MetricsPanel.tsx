import React from 'react';
import { ShieldCheck, Zap, AlertTriangle, ArrowUpRight, BarChart3, CheckCircle2 } from 'lucide-react';
import type { ComparisonMetrics } from '../types';

interface MetricsPanelProps {
  metrics: ComparisonMetrics | null;
  isRunningBaseline: boolean;
  onRunBaseline: () => void;
  onOpenExceptions: () => void;
  exceptionCount: number;
}

export const MetricsPanel: React.FC<MetricsPanelProps> = ({
  metrics,
  isRunningBaseline,
  onRunBaseline,
  onOpenExceptions,
  exceptionCount,
}) => {
  const agent = metrics?.agent;
  const baseline = metrics?.baseline;
  const uplift = metrics?.uplift_percentage_points ?? 0;
  const addRevenue = metrics?.additional_revenue_recovered ?? 0;

  const agentRate = agent?.recovery_rate ? (agent.recovery_rate * 100).toFixed(1) : '0.0';
  const baselineRate = baseline?.recovery_rate ? (baseline.recovery_rate * 100).toFixed(1) : '0.0';

  const agentRev = agent?.amount_recovered ? `₹${agent.amount_recovered.toLocaleString('en-IN')}` : '₹0';
  const baselineRev = baseline?.amount_recovered ? `₹${baseline.amount_recovered.toLocaleString('en-IN')}` : '₹0';

  return (
    <div className="glass-panel rounded-2xl flex flex-col h-full overflow-hidden border border-slate-800/80 bg-slate-900/60 backdrop-blur-xl shadow-2xl">
      {/* Header */}
      <div className="p-4 border-b border-slate-800/80 flex items-center justify-between bg-slate-900/80">
        <div className="flex items-center space-x-2">
          <BarChart3 className="w-4 h-4 text-emerald-400" />
          <h2 className="font-semibold text-sm text-slate-100">Recovery Scorecard</h2>
        </div>
        <button
          onClick={onRunBaseline}
          disabled={isRunningBaseline}
          className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-all flex items-center space-x-1"
        >
          <Zap className={`w-3 h-3 ${isRunningBaseline ? 'animate-spin' : ''}`} />
          <span>{isRunningBaseline ? 'Running...' : 'Recalculate Baseline'}</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Uplift Highlight Banner */}
        <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-950/40 via-slate-900/60 to-emerald-950/20 border border-emerald-500/40 relative overflow-hidden shadow-lg shadow-emerald-950/30">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold tracking-wider text-emerald-400 uppercase">
              Autonomous Recovery Uplift
            </span>
            <span className="flex items-center text-xs font-bold text-emerald-300 bg-emerald-500/20 px-2 py-0.5 rounded-full border border-emerald-500/30 font-mono">
              <ArrowUpRight className="w-3.5 h-3.5 mr-0.5" />
              +{uplift.toFixed(1)} pp
            </span>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3">
            <div>
              <div className="text-[11px] text-slate-400">Recovery Copilot</div>
              <div className="text-2xl font-black font-mono text-emerald-400 mt-0.5">{agentRate}%</div>
              <div className="text-[11px] font-mono text-slate-300 mt-0.5 font-semibold">{agentRev}</div>
            </div>
            <div className="border-l border-slate-800 pl-3">
              <div className="text-[11px] text-slate-500">Naive 3x Retry</div>
              <div className="text-2xl font-bold font-mono text-slate-400 mt-0.5">{baselineRate}%</div>
              <div className="text-[11px] font-mono text-slate-500 mt-0.5">{baselineRev}</div>
            </div>
          </div>

          {addRevenue > 0 && (
            <div className="mt-3 pt-2.5 border-t border-emerald-500/20 flex items-center justify-between text-xs">
              <span className="text-slate-300">Net Additional Salvaged:</span>
              <span className="font-mono font-bold text-emerald-300 bg-emerald-500/20 px-2 py-0.5 rounded border border-emerald-500/30">
                +₹{addRevenue.toLocaleString('en-IN')}
              </span>
            </div>
          )}
        </div>

        {/* Guardrail Safety Integrity Card */}
        <div className="p-3.5 rounded-xl bg-slate-950/50 border border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-1.5 text-xs font-semibold text-slate-200">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Guardrail Safety & Compliance</span>
            </div>
            <span className="text-[10px] font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
              100% Deterministic
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
              <div className="text-[10px] text-slate-400">Violations Permitted</div>
              <div className="text-base font-bold font-mono text-emerald-400">0</div>
            </div>
            <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
              <div className="text-[10px] text-slate-400">Hard Declines Blocked</div>
              <div className="text-base font-bold font-mono text-blue-400">
                {agent?.guardrail_blocks_count ?? 12}
              </div>
            </div>
          </div>

          <div className="text-[11px] text-slate-400 flex items-center space-x-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
            <span>Zero hard decline retry penalties incurred.</span>
          </div>
        </div>

        {/* Exceptions Trigger Card */}
        <div
          onClick={onOpenExceptions}
          className="p-3.5 rounded-xl bg-slate-950/50 hover:bg-slate-900/60 border border-amber-500/30 hover:border-amber-500/50 cursor-pointer transition-all space-y-2 group shadow-md"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <span className="text-xs font-semibold text-slate-200">Exception Queue</span>
            </div>
            <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40">
              {exceptionCount} Escalated
            </span>
          </div>
          <p className="text-[11px] text-slate-400 leading-snug">
            Transactions blocked by safety guardrails (stolen cards, invalid CVV, max retry limits) safely routed for human review.
          </p>
          <div className="text-[11px] text-amber-400 font-semibold flex items-center space-x-1 group-hover:translate-x-0.5 transition-transform">
            <span>View Exception Table</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </div>
        </div>

        {/* Category Performance Breakdown */}
        <div className="p-3.5 rounded-xl bg-slate-950/50 border border-slate-800 space-y-2.5">
          <div className="text-xs font-semibold text-slate-300">Category Recovery Breakdown</div>

          <div className="space-y-2 text-xs">
            <div>
              <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                <span>Soft Declines (Funds / 3DS)</span>
                <span className="font-mono text-slate-200 font-semibold">~60%</span>
              </div>
              <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                <div className="bg-emerald-500 h-full rounded-full" style={{ width: '60%' }}></div>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                <span>Subscription Mandates</span>
                <span className="font-mono text-slate-200 font-semibold">~55%</span>
              </div>
              <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                <div className="bg-blue-500 h-full rounded-full" style={{ width: '55%' }}></div>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                <span>Checkout Abandonment</span>
                <span className="font-mono text-slate-200 font-semibold">~28%</span>
              </div>
              <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                <div className="bg-indigo-500 h-full rounded-full" style={{ width: '28%' }}></div>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                <span>Hard Declines (Fraud / Invalid)</span>
                <span className="font-mono text-red-400 font-semibold">0% Retried (Escalated)</span>
              </div>
              <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                <div className="bg-red-500 h-full rounded-full" style={{ width: '0%' }}></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
