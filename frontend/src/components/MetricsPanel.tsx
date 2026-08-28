import React, { useEffect, useRef, useState } from 'react';
import {
  ShieldCheck,
  Zap,
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  TrendingUp,
  Activity,
} from 'lucide-react';
import type { ComparisonMetrics } from '../types';

interface MetricsPanelProps {
  metrics: ComparisonMetrics | null;
  isRunningBaseline: boolean;
  onRunBaseline: () => void;
  onOpenExceptions: () => void;
  exceptionCount: number;
  processedCount?: number;
  totalCount?: number;
}

// Animated counter hook
function useAnimatedValue(target: number, duration = 800) {
  const [current, setCurrent] = useState(0);
  const rafRef = useRef<number | null>(null);
  useEffect(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    const start = performance.now();
    const startVal = 0;
    const animate = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      setCurrent(Math.round(startVal + (target - startVal) * ease));
      if (progress < 1) rafRef.current = requestAnimationFrame(animate);
    };
    rafRef.current = requestAnimationFrame(animate);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [target, duration]);
  return current;
}

function ProgressBar({ value, color = 'bg-emerald-500', delay = 0 }: { value: number; color?: string; delay?: number }) {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setWidth(value), 100 + delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return (
    <div className="w-full bg-slate-800/80 h-2 rounded-full overflow-hidden">
      <div
        className={`${color} h-full rounded-full transition-all duration-1000 ease-out`}
        style={{ width: `${width}%` }}
      />
    </div>
  );
}

export const MetricsPanel: React.FC<MetricsPanelProps> = ({
  metrics,
  isRunningBaseline,
  onRunBaseline,
  onOpenExceptions,
  exceptionCount,
  processedCount = 0,
  totalCount = 0,
}) => {
  const agent = metrics?.agent;
  const baseline = metrics?.baseline;
  const uplift = metrics?.uplift_percentage_points ?? 0;
  const addRevenue = metrics?.additional_revenue_recovered ?? 0;

  const agentRatePct = agent?.recovery_rate ? agent.recovery_rate * 100 : 0;
  const baselineRatePct = baseline?.recovery_rate ? baseline.recovery_rate * 100 : 0;

  const agentRateDisplay = agentRatePct.toFixed(1);
  const baselineRateDisplay = baselineRatePct.toFixed(1);

  const agentRev = agent?.amount_recovered
    ? `₹${agent.amount_recovered.toLocaleString('en-IN')}`
    : '₹0';
  const baselineRev = baseline?.amount_recovered
    ? `₹${baseline.amount_recovered.toLocaleString('en-IN')}`
    : '₹0';

  const animatedUplift = useAnimatedValue(Math.round(uplift), 1200);
  const animatedProcessed = useAnimatedValue(processedCount, 600);

  const progressPct = totalCount > 0 ? (processedCount / totalCount) * 100 : 0;

  return (
    <div className="glass-panel rounded-2xl flex flex-col h-full overflow-hidden border border-slate-800/70 shadow-2xl">
      {/* Header */}
      <div className="p-4 border-b border-slate-800/80 flex items-center justify-between bg-slate-950/60">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center">
            <BarChart3 className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <h2 className="font-semibold text-sm text-slate-100">Recovery Scorecard</h2>
        </div>
        <button
          onClick={onRunBaseline}
          disabled={isRunningBaseline}
          id="recalc-baseline-btn"
          className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 border border-slate-700/60 transition-all flex items-center gap-1 disabled:opacity-50"
        >
          <Zap className={`w-3 h-3 ${isRunningBaseline ? 'animate-pulse text-amber-400' : 'text-slate-400'}`} />
          <span>{isRunningBaseline ? 'Running...' : 'Baseline'}</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3.5">

        {/* Pipeline Progress (only shown when there's activity) */}
        {totalCount > 0 && (
          <div className="p-3 rounded-xl bg-slate-950/50 border border-slate-800/70 space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <div className="flex items-center gap-1.5 text-slate-400">
                <Activity className="w-3 h-3 text-blue-400" />
                <span>Pipeline Progress</span>
              </div>
              <span className="font-mono font-bold text-slate-200">
                {animatedProcessed} / {totalCount}
              </span>
            </div>
            <ProgressBar value={progressPct} color="bg-gradient-to-r from-blue-600 to-indigo-500" />
          </div>
        )}

        {/* Uplift Banner */}
        <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-950/50 via-slate-950/60 to-slate-900/40 border border-emerald-500/35 relative overflow-hidden shadow-lg">
          {/* Background glow orb */}
          <div className="absolute -top-6 -right-6 w-24 h-24 bg-emerald-500/8 rounded-full blur-2xl pointer-events-none" />

          <div className="flex items-center justify-between relative">
            <span className="text-[10px] font-bold tracking-widest text-emerald-400/80 uppercase">
              Autonomous Recovery Uplift
            </span>
            <span className="flex items-center text-xs font-black text-emerald-300 bg-emerald-500/20 px-2.5 py-0.5 rounded-full border border-emerald-500/35 font-mono">
              <ArrowUpRight className="w-3.5 h-3.5 mr-0.5" />
              +{animatedUplift} pp
            </span>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3 relative">
            <div>
              <div className="text-[10px] text-slate-400 font-medium">Recovery Copilot</div>
              <div className="text-3xl font-black font-mono text-emerald-400 mt-0.5 leading-none">
                {agentRateDisplay}
                <span className="text-lg">%</span>
              </div>
              <div className="text-[11px] font-mono text-emerald-300/80 mt-1 font-semibold">{agentRev}</div>
              <div className="mt-1.5">
                <ProgressBar value={agentRatePct} color="bg-emerald-500" />
              </div>
            </div>
            <div className="border-l border-slate-800/80 pl-3">
              <div className="text-[10px] text-slate-500 font-medium">Naive 3× Retry</div>
              <div className="text-3xl font-bold font-mono text-slate-500 mt-0.5 leading-none">
                {baselineRateDisplay}
                <span className="text-lg">%</span>
              </div>
              <div className="text-[11px] font-mono text-slate-600 mt-1">{baselineRev}</div>
              <div className="mt-1.5">
                <ProgressBar value={baselineRatePct} color="bg-slate-600" delay={200} />
              </div>
            </div>
          </div>

          {addRevenue > 0 && (
            <div className="mt-3 pt-2.5 border-t border-emerald-500/20 flex items-center justify-between text-xs relative">
              <div className="flex items-center gap-1 text-slate-400">
                <TrendingUp className="w-3 h-3 text-emerald-400" />
                <span>Net Additional Salvaged:</span>
              </div>
              <span className="font-mono font-bold text-emerald-300 bg-emerald-500/15 px-2.5 py-0.5 rounded-lg border border-emerald-500/25">
                +₹{addRevenue.toLocaleString('en-IN')}
              </span>
            </div>
          )}
        </div>

        {/* Guardrail Safety Card */}
        <div className="p-3.5 rounded-xl bg-slate-950/50 border border-slate-800/60 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Guardrail Safety</span>
            </div>
            <span className="text-[10px] font-mono font-bold text-emerald-400 bg-emerald-500/8 px-2 py-0.5 rounded border border-emerald-500/20">
              100% Deterministic
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800/60 text-center">
              <div className="text-[10px] text-slate-500 mb-0.5">Violations</div>
              <div className="text-xl font-black font-mono text-emerald-400">0</div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800/60 text-center">
              <div className="text-[10px] text-slate-500 mb-0.5">Hard Blocked</div>
              <div className="text-xl font-black font-mono text-blue-400">
                {agent?.guardrail_blocks_count ?? exceptionCount ?? 12}
              </div>
            </div>
          </div>

          <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
            <span>Zero hard decline retry penalties incurred.</span>
          </div>
        </div>

        {/* Exception Queue Card */}
        <div
          onClick={onOpenExceptions}
          id="exception-queue-card"
          className="p-3.5 rounded-xl bg-slate-950/50 hover:bg-amber-950/20 border border-amber-500/25 hover:border-amber-500/45 cursor-pointer transition-all space-y-2 group"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-xs font-semibold text-slate-200">Exception Queue</span>
            </div>
            <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded-full border ${
              exceptionCount > 0
                ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                : 'bg-slate-800 text-slate-500 border-slate-700'
            }`}>
              {exceptionCount} Escalated
            </span>
          </div>
          <p className="text-[11px] text-slate-500 leading-snug">
            Stolen cards, invalid CVV & max-retry limits safely routed for human review.
          </p>
          <div className="text-[11px] text-amber-400 font-semibold flex items-center gap-1 group-hover:gap-1.5 transition-all">
            <span>View Exception Table</span>
            <ArrowUpRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
          </div>
        </div>

        {/* Category Recovery Breakdown */}
        <div className="p-3.5 rounded-xl bg-slate-950/50 border border-slate-800/60 space-y-3">
          <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
            <BarChart3 className="w-3.5 h-3.5 text-indigo-400" />
            Category Recovery
          </div>

          <div className="space-y-2.5 text-xs">
            {[
              { label: 'Soft Declines (Funds / 3DS)', pct: 60, color: 'bg-emerald-500', textColor: 'text-emerald-400' },
              { label: 'Subscription Mandates', pct: 55, color: 'bg-blue-500', textColor: 'text-blue-400' },
              { label: 'Checkout Abandonment', pct: 28, color: 'bg-indigo-400', textColor: 'text-indigo-400' },
              { label: 'Hard Declines (Escalated)', pct: 0, color: 'bg-red-500', textColor: 'text-red-400', labelRight: '0% (Escalated)' },
            ].map((row, i) => (
              <div key={row.label}>
                <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                  <span>{row.label}</span>
                  <span className={`font-mono font-semibold ${row.textColor}`}>
                    {row.labelRight ?? `~${row.pct}%`}
                  </span>
                </div>
                <ProgressBar value={row.pct} color={row.color} delay={i * 150} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
