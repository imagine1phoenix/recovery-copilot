import React from 'react';
import {
  Database,
  Brain,
  ShieldCheck,
  Clock,
  Send,
  Radio,
} from 'lucide-react';

interface PipelineFlowBarProps {
  currentStage?: number; // 1 to 6
  isRunning?: boolean;
  isRecovered?: boolean;
  isEscalated?: boolean;
}

export const PipelineFlowBar: React.FC<PipelineFlowBarProps> = ({
  currentStage = 6,
  isRunning = false,
  isRecovered = false,
  isEscalated = false,
}) => {
  const stages = [
    {
      step: 1,
      name: 'Ingest',
      label: 'Detection',
      icon: Database,
      color: 'blue',
    },
    {
      step: 2,
      name: 'Claude LLM',
      label: 'Diagnosis',
      icon: Brain,
      color: 'indigo',
    },
    {
      step: 3,
      name: 'Guardrail',
      label: 'Firewall',
      icon: ShieldCheck,
      color: 'emerald',
    },
    {
      step: 4,
      name: 'Timing',
      label: 'Delay Model',
      icon: Clock,
      color: 'cyan',
    },
    {
      step: 5,
      name: 'Razorpay',
      label: 'Nudge Link',
      icon: Send,
      color: 'purple',
    },
    {
      step: 6,
      name: 'Webhook',
      label: isRecovered ? 'Recovered ✓' : isEscalated ? 'Escalated' : 'Loop Closed',
      icon: Radio,
      color: isRecovered ? 'emerald' : isEscalated ? 'amber' : 'blue',
    },
  ];

  return (
    <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 shadow-inner">
      <div className="flex items-center justify-between text-[10px] font-mono font-bold text-slate-400 mb-2 px-1">
        <span className="uppercase tracking-wider flex items-center gap-1.5 text-slate-300">
          <span className={`w-2 h-2 rounded-full ${isRunning ? 'bg-blue-400 animate-ping' : 'bg-emerald-400'}`} />
          End-to-End Autonomous Pipeline Flow
        </span>
        <span className="text-slate-500 hidden sm:inline">
          {isRunning ? 'STREAMING COGNITIVE STAGES' : 'STAGE 1–6 VERIFIED'}
        </span>
      </div>

      <div className="grid grid-cols-6 gap-1 relative items-center">
        {stages.map((stage, idx) => {
          const Icon = stage.icon;
          const isPassed = currentStage >= stage.step;
          const isCurrent = isRunning && currentStage === stage.step;

          return (
            <div key={stage.step} className="flex flex-col items-center relative group">
              {/* Connector line behind */}
              {idx < stages.length - 1 && (
                <div
                  className={`absolute top-4 left-1/2 w-full h-0.5 z-0 transition-colors duration-500 ${
                    currentStage > stage.step
                      ? 'bg-gradient-to-r from-blue-500 to-indigo-500'
                      : 'bg-slate-800'
                  }`}
                />
              )}

              {/* Stage Node */}
              <div
                className={`relative z-10 w-8 h-8 rounded-xl flex items-center justify-center transition-all duration-300 ${
                  isCurrent
                    ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/50 scale-110 ring-2 ring-blue-400'
                    : isPassed
                    ? stage.step === 6 && isRecovered
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 shadow-sm shadow-emerald-500/20'
                      : 'bg-slate-900 text-slate-200 border border-slate-700 hover:border-slate-500'
                    : 'bg-slate-950 text-slate-600 border border-slate-800'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isCurrent ? 'animate-pulse' : ''}`} />
                {isPassed && !isCurrent && (
                  <span className="absolute -top-1 -right-1 w-3 h-3 bg-emerald-500 text-slate-950 rounded-full flex items-center justify-center text-[8px] font-bold">
                    ✓
                  </span>
                )}
              </div>

              {/* Text Label */}
              <div className="mt-1.5 text-center">
                <div
                  className={`text-[9px] font-bold tracking-tight truncate max-w-[55px] ${
                    isCurrent
                      ? 'text-blue-300 font-extrabold'
                      : isPassed
                      ? 'text-slate-200'
                      : 'text-slate-500'
                  }`}
                >
                  {stage.name}
                </div>
                <div className="text-[8px] font-mono text-slate-500 truncate max-w-[55px] hidden sm:block">
                  {stage.label}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
