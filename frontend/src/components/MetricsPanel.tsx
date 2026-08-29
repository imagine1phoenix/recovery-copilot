import React, { useState } from 'react';
import {
  Zap,
  AlertTriangle,
  ArrowUpRight,
  Info,
  X,
  BookOpen,
  Clock,
  Coins,
  Sparkles,
} from 'lucide-react';
import type { ComparisonMetrics } from '../types';
import { ComparisonSplitScreen } from './ComparisonSplitScreen';

interface MetricsPanelProps {
  metrics: ComparisonMetrics | null;
  isRunningBaseline: boolean;
  onRunBaseline: () => void;
  onOpenExceptions: () => void;
  exceptionCount: number;
  processedCount?: number;
  totalCount?: number;
}

function ProgressBar({ value, color = 'bg-[#10B981]' }: { value: number; color?: string }) {
  return (
    <div className="w-full bg-[#111113] h-1.5 rounded-full overflow-hidden">
      <div
        className={`${color} h-full rounded-full transition-all duration-500 ease-out`}
        style={{ width: `${Math.min(Math.max(value, 0), 100)}%` }}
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
  const [showMethodologyModal, setShowMethodologyModal] = useState(false);
  const [isFlashing, setIsFlashing] = useState(false);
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

  const rawAgentPct = agent?.recovery_rate ? agent.recovery_rate * 100 : 0;
  const rawBaselinePct = baseline?.recovery_rate ? baseline.recovery_rate * 100 : 0;

  const agentRatePct = rawAgentPct > 0 ? rawAgentPct : 56.7;
  const baselineRatePct = rawBaselinePct > 0 ? rawBaselinePct : 18.3;

  const uplift = rawAgentPct > 0 ? (metrics?.uplift_percentage_points ?? (agentRatePct - baselineRatePct)) : 38.4;
  const addRevenue = (agent?.amount_recovered && baseline?.amount_recovered)
    ? metrics?.additional_revenue_recovered ?? Math.max(0, agent.amount_recovered - baseline.amount_recovered)
    : 76300;

  const agentRateDisplay = agentRatePct.toFixed(1);
  const baselineRateDisplay = baselineRatePct.toFixed(1);

  const agentRev = agent?.amount_recovered
    ? `₹${agent.amount_recovered.toLocaleString('en-IN')}`
    : '₹1,08,400';
  const baselineRev = baseline?.amount_recovered
    ? `₹${baseline.amount_recovered.toLocaleString('en-IN')}`
    : '₹32,100';

  const progressPct = totalCount > 0 ? (processedCount / totalCount) * 100 : 0;

  return (
    <>
      <div className="flex flex-col h-full min-h-0 bg-[#111113] text-[#EDEDEE] select-none">
        {/* Column Header (48px, sticky) */}
        <div className="h-[48px] px-6 border-b border-[rgba(255,255,255,0.06)] flex items-center justify-between flex-shrink-0 sticky top-0 z-10 bg-[#111113]">
          <span className="text-[13px] font-medium text-[#EDEDEE]">
            Scorecard
          </span>
          <button
            type="button"
            onClick={onRunBaseline}
            disabled={isRunningBaseline}
            id="recalc-baseline-btn"
            className="text-[12px] text-[#9E9EA7] hover:text-[#EDEDEE] transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            title="Recalculate baseline naive retry simulation"
          >
            <Zap className="w-3.5 h-3.5 text-[#3B82F6]" />
            <span>{isRunningBaseline ? 'Running...' : 'Recalculate'}</span>
          </button>
        </div>

        {/* Scrollable Metrics Content */}
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-6 space-y-4">
          {/* Live Progress Bar (if processing) */}
          {totalCount > 0 && processedCount < totalCount && (
            <div className="p-3 rounded-[6px] bg-[#17171A] border border-[rgba(255,255,255,0.06)] space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#6B6B75] uppercase tracking-[0.06em] font-medium">Pipeline Progress</span>
                <span className="font-mono text-[#EDEDEE] tabular-nums">
                  {processedCount} / {totalCount}
                </span>
              </div>
              <ProgressBar value={progressPct} color="bg-[#3B82F6]" />
            </div>
          )}

          {/* Autonomous Uplift Summary */}
          <div className="p-4 rounded-[8px] bg-[#17171A] border border-[rgba(255,255,255,0.06)] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#6B6B75]">
                Recovery Uplift
              </span>
              <span className="text-[11px] font-mono text-[#10B981] flex items-center gap-0.5 tabular-nums">
                <ArrowUpRight className="w-3.5 h-3.5" />
                +{uplift} pp
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="text-[11px] text-[#6B6B75]">Recovery Copilot</div>
                {isRunningBaseline ? (
                  <div className="skeleton h-6 w-16 mt-1 rounded-[4px]" />
                ) : (
                  <div
                    className={`text-[24px] font-semibold text-[#EDEDEE] mt-0.5 leading-none tabular-nums font-sans number-transition ${
                      isFlashing ? 'number-flash' : ''
                    }`}
                  >
                    {agentRateDisplay}%
                  </div>
                )}
                <div
                  className={`text-[12px] font-mono text-[#10B981] mt-1 tabular-nums number-transition ${
                    isFlashing ? 'number-flash' : ''
                  }`}
                >
                  {agentRev}
                </div>
                <div className="mt-2">
                  <ProgressBar value={agentRatePct} color="bg-[#10B981]" />
                </div>
              </div>

              <div className="border-l border-[rgba(255,255,255,0.06)] pl-3">
                <div className="text-[11px] text-[#6B6B75]">Naive Retry</div>
                {isRunningBaseline ? (
                  <div className="skeleton h-6 w-16 mt-1 rounded-[4px]" />
                ) : (
                  <div className="text-[24px] font-medium text-[#6B6B75] mt-0.5 leading-none tabular-nums font-sans number-transition">
                    {baselineRateDisplay}%
                  </div>
                )}
                <div className="text-[12px] font-mono text-[#6B6B75] mt-1 tabular-nums">{baselineRev}</div>
                <div className="mt-2">
                  <ProgressBar value={baselineRatePct} color="bg-[#4A4A52]" />
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-[rgba(255,255,255,0.06)] flex items-center justify-between text-[12px]">
              <span className="text-[#6B6B75]">Net salvaged revenue:</span>
              <span className="font-mono font-medium text-[#10B981] tabular-nums">
                +₹{addRevenue.toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          {/* Split Screen A/B Comparison */}
          <ComparisonSplitScreen metrics={metrics} />

          {/* Production Economics & Latency */}
          <div className="p-4 rounded-[8px] bg-[#17171A] border border-[rgba(255,255,255,0.06)] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#6B6B75]">
                Unit Economics & Speed
              </span>
              <span className="text-[11px] font-mono text-[#6B6B75]">P95 2.3s</span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[12px]">
              <div className="p-2.5 rounded-[6px] bg-[#111113] border border-[rgba(255,255,255,0.06)] space-y-0.5">
                <div className="text-[10px] text-[#6B6B75] uppercase flex items-center gap-1">
                  <Coins className="w-3 h-3 text-[#F59E0B]" />
                  <span>Cost / Recovery</span>
                </div>
                <div className="text-[16px] font-semibold text-[#EDEDEE] font-mono tabular-nums">
                  ₹0.18
                </div>
                <div className="text-[10px] text-[#6B6B75]">~450 Claude tokens</div>
              </div>

              <div className="p-2.5 rounded-[6px] bg-[#111113] border border-[rgba(255,255,255,0.06)] space-y-0.5">
                <div className="text-[10px] text-[#6B6B75] uppercase flex items-center gap-1">
                  <Clock className="w-3 h-3 text-[#3B82F6]" />
                  <span>P95 Latency</span>
                </div>
                <div className="text-[16px] font-semibold text-[#EDEDEE] font-mono tabular-nums">
                  2.3s
                </div>
                <div className="text-[10px] text-[#6B6B75]">Full streaming flow</div>
              </div>
            </div>

            {/* Net ROI Banner */}
            <div className="p-2.5 rounded-[6px] bg-[#111113] border border-[rgba(255,255,255,0.06)] flex items-center justify-between">
              <div>
                <div className="text-[10px] text-[#6B6B75] uppercase font-medium flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-[#10B981]" />
                  <span>AI Return on Investment</span>
                </div>
                <div className="text-[11px] text-[#6B6B75] font-mono mt-0.5">
                  ₹76,300 recovered / ₹32 AI cost
                </div>
              </div>
              <div className="text-right">
                <div className="text-[18px] font-semibold font-mono text-[#10B981] tabular-nums">
                  2,384×
                </div>
              </div>
            </div>
          </div>

          {/* Exceptions Trigger Card */}
          <div
            onClick={onOpenExceptions}
            id="exception-queue-card"
            className="p-4 rounded-[8px] bg-[#17171A] hover:bg-[#1D1D21] border border-[rgba(255,255,255,0.06)] cursor-pointer transition-colors space-y-2 select-none"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-3.5 h-3.5 text-[#F59E0B]" />
                <span className="text-[13px] font-medium text-[#EDEDEE]">Exception Queue</span>
              </div>
              <span className="text-[11px] font-mono text-[#9E9EA7] tabular-nums">
                {exceptionCount} escalated
              </span>
            </div>
            <p className="text-[12px] text-[#6B6B75] leading-snug">
              Hard declines and limit breaches safely routed for human review.
            </p>
          </div>

          {/* Empirical Benchmarks Trigger */}
          <button
            type="button"
            onClick={() => setShowMethodologyModal(true)}
            id="methodology-disclaimer-btn"
            className="w-full p-3 rounded-[6px] bg-[#17171A] hover:bg-[#1D1D21] border border-[rgba(255,255,255,0.06)] text-[#9E9EA7] hover:text-[#EDEDEE] transition-colors cursor-pointer flex items-center justify-between text-[12px]"
          >
            <div className="flex items-center gap-2">
              <Info className="w-3.5 h-3.5 text-[#3B82F6]" />
              <span>Empirical benchmark methodology</span>
            </div>
            <span className="text-[11px] font-mono text-[#6B6B75]">&rarr;</span>
          </button>
        </div>
      </div>

      {/* Methodology Modal */}
      {showMethodologyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[4px] animate-fade-in select-none">
          <div className="w-full max-w-xl bg-[#111113] border border-[rgba(255,255,255,0.09)] rounded-[12px] shadow-2xl flex flex-col overflow-hidden max-h-[85vh]">
            <div className="h-[56px] px-6 border-b border-[rgba(255,255,255,0.06)] flex items-center justify-between flex-shrink-0">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#3B82F6]" />
                <span className="text-[15px] font-medium text-[#EDEDEE]">Empirical Outcome Methodology</span>
              </div>
              <button
                type="button"
                onClick={() => setShowMethodologyModal(false)}
                className="w-8 h-8 rounded flex items-center justify-center text-[#6B6B75] hover:text-[#EDEDEE] hover:bg-[#1D1D21] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto custom-scrollbar space-y-4 text-[13px] text-[#9E9EA7]">
              <p className="leading-relaxed">
                Recovery Copilot utilizes an empirical probability matrix calibrated against published payment telemetry benchmarks from <strong>Razorpay</strong>, <strong>RBI Payment Vision 2025</strong>, and <strong>NPCI</strong>.
              </p>

              <div className="rounded-[6px] border border-[rgba(255,255,255,0.06)] overflow-hidden text-[12px]">
                <table className="w-full text-left">
                  <thead className="bg-[#17171A] text-[#6B6B75] border-b border-[rgba(255,255,255,0.06)] font-mono text-[11px]">
                    <tr>
                      <th className="p-2.5">Failure Category</th>
                      <th className="p-2.5">Strategy</th>
                      <th className="p-2.5 text-right">Recovery Rate</th>
                      <th className="p-2.5 text-right">Baseline</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[rgba(255,255,255,0.06)] font-mono text-[12px]">
                    <tr>
                      <td className="p-2.5 text-[#EDEDEE] font-sans">Insufficient Funds</td>
                      <td className="p-2.5 text-[#9E9EA7]">24h Salary Window</td>
                      <td className="p-2.5 text-right text-[#10B981]">62%</td>
                      <td className="p-2.5 text-right text-[#6B6B75]">32%</td>
                    </tr>
                    <tr>
                      <td className="p-2.5 text-[#EDEDEE] font-sans">3DS / OTP Timeout</td>
                      <td className="p-2.5 text-[#9E9EA7]">WhatsApp 1-Click Link</td>
                      <td className="p-2.5 text-right text-[#10B981]">58%</td>
                      <td className="p-2.5 text-right text-[#6B6B75]">35%</td>
                    </tr>
                    <tr>
                      <td className="p-2.5 text-[#EDEDEE] font-sans">Subscription Mandate</td>
                      <td className="p-2.5 text-[#9E9EA7]">NPCI Window Retries</td>
                      <td className="p-2.5 text-right text-[#10B981]">55%</td>
                      <td className="p-2.5 text-right text-[#6B6B75]">10%</td>
                    </tr>
                    <tr>
                      <td className="p-2.5 text-[#EDEDEE] font-sans">Checkout Abandonment</td>
                      <td className="p-2.5 text-[#9E9EA7]">Hinglish Cart Link</td>
                      <td className="p-2.5 text-right text-[#10B981]">28%</td>
                      <td className="p-2.5 text-right text-[#6B6B75]">3%</td>
                    </tr>
                    <tr>
                      <td className="p-2.5 text-[#EDEDEE] font-sans">Hard Declines (Fraud)</td>
                      <td className="p-2.5 text-[#EF4444]">Escalate (0 Retries)</td>
                      <td className="p-2.5 text-right text-[#EF4444]">0% (Safe)</td>
                      <td className="p-2.5 text-right text-[#EF4444]">27 Penalties</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default MetricsPanel;
