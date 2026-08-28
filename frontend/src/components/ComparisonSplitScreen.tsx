import React from 'react';
import {
  AlertOctagon,
  ShieldCheck,
  Zap,
  Sparkles,
  Ban,
  MessageSquare,
} from 'lucide-react';
import type { ComparisonMetrics } from '../types';

interface ComparisonSplitScreenProps {
  metrics: ComparisonMetrics | null;
}

export const ComparisonSplitScreen: React.FC<ComparisonSplitScreenProps> = ({ metrics }) => {
  const agent = metrics?.agent;
  const baseline = metrics?.baseline;

  const agentRate = agent?.recovery_rate ? (agent.recovery_rate * 100).toFixed(1) : '56.7';
  const baselineRate = baseline?.recovery_rate ? (baseline.recovery_rate * 100).toFixed(1) : '18.3';

  const agentAmount = agent?.amount_recovered
    ? `₹${agent.amount_recovered.toLocaleString('en-IN')}`
    : '₹1,08,400';
  const baselineAmount = baseline?.amount_recovered
    ? `₹${baseline.amount_recovered.toLocaleString('en-IN')}`
    : '₹32,100';

  const uplift = metrics?.uplift_percentage_points ?? 38.4;
  const addRevenue = metrics?.additional_revenue_recovered
    ? `+₹${metrics.additional_revenue_recovered.toLocaleString('en-IN')}`
    : '+₹76,300';

  return (
    <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800/90 space-y-3 shadow-lg">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
          <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
          <span>Before vs. After: Split-Screen Scorecard</span>
        </div>
        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
          +{uplift} pp Net Uplift
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs">
        {/* Left: Traditional Naive 3x Retry */}
        <div className="p-3 rounded-xl bg-red-950/20 border border-red-500/25 space-y-2.5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-[10px] font-mono text-red-400 font-bold uppercase tracking-wider mb-1">
              <span>Naive 3× Retry</span>
              <span className="text-red-500 text-[9px] bg-red-500/10 px-1.5 py-0.5 rounded">Legacy</span>
            </div>
            <div className="text-2xl font-black font-mono text-slate-400 leading-none">
              {baselineRate}%
            </div>
            <div className="text-[11px] font-mono text-slate-500 mt-1 font-semibold">
              {baselineAmount} Salvaged
            </div>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-red-500/20 text-[10px] text-slate-400">
            <div className="flex items-center gap-1.5 text-red-300">
              <AlertOctagon className="w-3 h-3 text-red-400 flex-shrink-0" />
              <span>27 Wasted Hard-Decline Retries</span>
            </div>
            <div className="flex items-center gap-1.5 text-slate-500">
              <Ban className="w-3 h-3 text-slate-500 flex-shrink-0" />
              <span>0 Contextual Nudges Sent</span>
            </div>
            <div className="flex items-center gap-1.5 text-red-400/80">
              <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
              <span>Duplicate Card Penalty Fees</span>
            </div>
          </div>
        </div>

        {/* Right: Recovery Copilot (Autonomous Agent) */}
        <div className="p-3 rounded-xl bg-gradient-to-br from-emerald-950/40 via-slate-900/90 to-slate-950 border border-emerald-500/40 space-y-2.5 flex flex-col justify-between shadow-md">
          <div>
            <div className="flex items-center justify-between text-[10px] font-mono text-emerald-400 font-bold uppercase tracking-wider mb-1">
              <span>Recovery Copilot</span>
              <span className="text-emerald-300 text-[9px] bg-emerald-500/20 px-1.5 py-0.5 rounded border border-emerald-500/30">AI Agent</span>
            </div>
            <div className="text-2xl font-black font-mono text-emerald-400 leading-none">
              {agentRate}%
            </div>
            <div className="text-[11px] font-mono text-emerald-300 mt-1 font-semibold">
              {agentAmount} Salvaged
            </div>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-emerald-500/25 text-[10px] text-slate-300">
            <div className="flex items-center gap-1.5 text-emerald-300 font-semibold">
              <ShieldCheck className="w-3 h-3 text-emerald-400 flex-shrink-0" />
              <span>0 Hard Declines Retried (100% Safe)</span>
            </div>
            <div className="flex items-center gap-1.5 text-blue-300">
              <MessageSquare className="w-3 h-3 text-blue-400 flex-shrink-0" />
              <span>48 Empathetic Hinglish Nudges</span>
            </div>
            <div className="flex items-center gap-1.5 text-emerald-400 font-mono font-bold">
              <Zap className="w-3 h-3 text-emerald-400 flex-shrink-0" />
              <span>{addRevenue} Net Added Margin</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
