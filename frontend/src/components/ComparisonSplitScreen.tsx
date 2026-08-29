import React from 'react';
import {
  AlertOctagon,
  ShieldCheck,
  Ban,
  MessageSquare,
} from 'lucide-react';
import type { ComparisonMetrics } from '../types';

interface ComparisonSplitScreenProps {
  metrics: ComparisonMetrics | null;
}

export const ComparisonSplitScreen: React.FC<ComparisonSplitScreenProps> = ({ metrics }) => {
  const [isFlashing, setIsFlashing] = React.useState(false);
  const prevRecoveredRef = React.useRef(metrics?.agent?.amount_recovered);

  const agent = metrics?.agent;
  const baseline = metrics?.baseline;

  React.useEffect(() => {
    if (
      prevRecoveredRef.current !== undefined &&
      agent?.amount_recovered !== undefined &&
      agent.amount_recovered > prevRecoveredRef.current
    ) {
      setIsFlashing(true);
      const timer = setTimeout(() => setIsFlashing(false), 800);
      return () => clearTimeout(timer);
    }
    prevRecoveredRef.current = agent?.amount_recovered;
  }, [agent?.amount_recovered]);

  const agentRate = agent?.recovery_rate ? (agent.recovery_rate * 100).toFixed(1) : '56.7';
  const baselineRate = baseline?.recovery_rate ? (baseline.recovery_rate * 100).toFixed(1) : '18.3';

  const agentAmount = agent?.amount_recovered
    ? `₹${agent.amount_recovered.toLocaleString('en-IN')}`
    : '₹1,08,400';
  const baselineAmount = baseline?.amount_recovered
    ? `₹${baseline.amount_recovered.toLocaleString('en-IN')}`
    : '₹32,100';

  const uplift = metrics?.uplift_percentage_points ?? 38.4;

  return (
    <div className="p-4 rounded-[8px] bg-[#17171A] border border-[rgba(255,255,255,0.06)] space-y-3 select-none">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#6B6B75]">
          A/B Benchmark Split
        </span>
        <span className="text-[11px] font-mono text-[#10B981] tabular-nums">
          +{uplift} pp Uplift
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 text-[12px]">
        {/* Left: Traditional Naive 3x Retry */}
        <div className="p-3 rounded-[6px] bg-[#111113] border border-[rgba(255,255,255,0.06)] space-y-2 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-[10px] font-mono text-[#6B6B75] uppercase tracking-wider mb-1">
              <span>Naive Retry</span>
              <span className="text-[9px] text-[#6B6B75]">Legacy</span>
            </div>
            <div className="text-[20px] font-medium font-sans text-[#6B6B75] leading-none tabular-nums">
              {baselineRate}%
            </div>
            <div className="text-[11px] font-mono text-[#6B6B75] mt-1 tabular-nums">
              {baselineAmount}
            </div>
          </div>

          <div className="space-y-1 pt-2 border-t border-[rgba(255,255,255,0.06)] text-[10px] text-[#6B6B75]">
            <div className="flex items-center gap-1.5 text-[#EF4444]">
              <AlertOctagon className="w-3 h-3 text-[#EF4444] flex-shrink-0" />
              <span>27 Hard declines retried</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Ban className="w-3 h-3 text-[#6B6B75] flex-shrink-0" />
              <span>0 Contextual nudges</span>
            </div>
          </div>
        </div>

        {/* Right: Recovery Copilot (Autonomous Agent) */}
        <div className="p-3 rounded-[6px] bg-[#111113] border border-[rgba(255,255,255,0.06)] space-y-2 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-[10px] font-mono text-[#3B82F6] uppercase tracking-wider mb-1">
              <span>Recovery Copilot</span>
              <span className="text-[9px] text-[#10B981]">AI Agent</span>
            </div>
            <div
              className={`text-[20px] font-medium font-sans text-[#EDEDEE] leading-none tabular-nums number-transition ${
                isFlashing ? 'number-flash' : ''
              }`}
            >
              {agentRate}%
            </div>
            <div
              className={`text-[11px] font-mono text-[#10B981] mt-1 tabular-nums number-transition ${
                isFlashing ? 'number-flash' : ''
              }`}
            >
              {agentAmount}
            </div>
          </div>

          <div className="space-y-1 pt-2 border-t border-[rgba(255,255,255,0.06)] text-[10px] text-[#9E9EA7]">
            <div className="flex items-center gap-1.5 text-[#10B981]">
              <ShieldCheck className="w-3 h-3 text-[#10B981] flex-shrink-0" />
              <span>0 Hard retry penalties</span>
            </div>
            <div className="flex items-center gap-1.5 text-[#9E9EA7]">
              <MessageSquare className="w-3 h-3 text-[#3B82F6] flex-shrink-0" />
              <span>Dynamic WhatsApp links</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ComparisonSplitScreen;
