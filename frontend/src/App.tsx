import React, { useEffect, useState } from 'react';
import { ShieldCheck, Activity, Terminal, RefreshCw, Cpu, Layers } from 'lucide-react';
import { api } from './api/client';

export const App: React.FC = () => {
  const [backendHealth, setBackendHealth] = useState<{
    status: string;
    service: string;
    simulation_mode?: boolean;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkBackend = async () => {
      try {
        const data = await api.getHealth();
        setBackendHealth(data);
      } catch {
        setBackendHealth(null);
      } finally {
        setLoading(false);
      }
    };
    checkBackend();
  }, []);

  return (
    <div className="min-h-screen bg-[#0B0F19] text-slate-100 flex flex-col font-sans">
      {/* Top Navigation Bar */}
      <header className="border-b border-slate-800/80 bg-slate-900/60 backdrop-blur-md sticky top-0 z-50 px-6 py-3.5 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center shadow-lg shadow-blue-500/20">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-bold text-lg tracking-tight bg-gradient-to-r from-white via-slate-200 to-slate-400 bg-clip-text text-transparent">
                Recovery Copilot
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
                Track 03
              </span>
            </div>
            <p className="text-xs text-slate-400">Autonomous Payment Recovery Agent for Indian Merchants</p>
          </div>
        </div>

        {/* Global Controls & Status */}
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2 bg-slate-800/50 border border-slate-700/60 rounded-full px-3 py-1 text-xs">
            <span className="relative flex h-2 w-2">
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${backendHealth ? 'bg-emerald-400' : 'bg-amber-400'} opacity-75`}></span>
              <span className={`relative inline-flex rounded-full h-2 w-2 ${backendHealth ? 'bg-emerald-500' : 'bg-amber-500'}`}></span>
            </span>
            <span className="text-slate-300">
              Backend: {loading ? 'Checking...' : backendHealth ? 'Connected (Port 8000)' : 'Connecting...'}
            </span>
          </div>

          <div className="flex items-center space-x-2">
            <button
              disabled
              className="px-3.5 py-1.5 rounded-lg bg-slate-800 text-slate-400 text-xs font-medium cursor-not-allowed flex items-center space-x-1.5 border border-slate-700"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Run Baseline</span>
            </button>
            <button
              disabled
              className="px-4 py-1.5 rounded-lg bg-blue-600/50 text-blue-200 text-xs font-semibold cursor-not-allowed flex items-center space-x-1.5 shadow-md shadow-blue-500/10"
            >
              <Cpu className="w-3.5 h-3.5" />
              <span>Run Agent Pipeline</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main 3-Column Cockpit Workspace */}
      <main className="flex-1 p-6 grid grid-cols-12 gap-6 max-w-[1700px] w-full mx-auto">
        {/* Column 1: Batch Feed (30% -> 4 cols) */}
        <section className="col-span-12 lg:col-span-4 flex flex-col space-y-4">
          <div className="glass-panel rounded-xl p-4 flex flex-col h-[calc(100vh-140px)]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center space-x-2">
                <Layers className="w-4 h-4 text-blue-400" />
                <h2 className="font-semibold text-sm text-slate-200">Transaction Batch Feed</h2>
              </div>
              <span className="text-xs bg-slate-800 text-slate-400 px-2 py-0.5 rounded-md border border-slate-700">
                60 Items Loaded
              </span>
            </div>
            <div className="flex-1 flex flex-col items-center justify-center text-center p-6 space-y-3 text-slate-400">
              <div className="w-12 h-12 rounded-full bg-slate-800/80 border border-slate-700/60 flex items-center justify-center text-slate-400">
                <Layers className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-slate-300">Phase 1: Foundation Ready</p>
                <p className="text-xs text-slate-500 max-w-xs">
                  Synthetic transaction dataset generated (~40% Soft, ~20% Hard, ~25% Abandonment, ~15% Mandates).
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Column 2: Reasoning Console (40% -> 5 cols) */}
        <section className="col-span-12 lg:col-span-5 flex flex-col space-y-4">
          <div className="glass-panel rounded-xl p-4 flex flex-col h-[calc(100vh-140px)]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center space-x-2">
                <Terminal className="w-4 h-4 text-indigo-400" />
                <h2 className="font-semibold text-sm text-slate-200">Live Reasoning & Guardrails</h2>
              </div>
              <span className="text-xs text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded-md border border-indigo-500/20 font-mono">
                Claude Sonnet 4
              </span>
            </div>
            <div className="flex-1 flex flex-col items-center justify-center text-center p-6 space-y-3 text-slate-400">
              <div className="w-12 h-12 rounded-full bg-indigo-950/40 border border-indigo-800/40 flex items-center justify-center text-indigo-400">
                <Cpu className="w-6 h-6 animate-pulse" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-slate-300">Agent Cognitive Engine</p>
                <p className="text-xs text-slate-500 max-w-sm">
                  Ready to stream LLM diagnoses, deterministic guardrail validations, and tone-adaptive Hinglish nudge previews.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Column 3: Metrics & Comparison Panel (30% -> 3 cols) */}
        <section className="col-span-12 lg:col-span-3 flex flex-col space-y-4">
          <div className="glass-panel rounded-xl p-4 flex flex-col h-[calc(100vh-140px)]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center space-x-2">
                <Activity className="w-4 h-4 text-emerald-400" />
                <h2 className="font-semibold text-sm text-slate-200">Metrics & Uplift</h2>
              </div>
              <span className="text-xs text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                Benchmark
              </span>
            </div>
            <div className="flex-1 flex flex-col items-center justify-center text-center p-6 space-y-3 text-slate-400">
              <div className="w-12 h-12 rounded-full bg-emerald-950/40 border border-emerald-800/40 flex items-center justify-center text-emerald-400">
                <Activity className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-slate-300">Uplift Tracker Ready</p>
                <p className="text-xs text-slate-500 max-w-xs">
                  Will benchmark autonomous recovery rate vs. naive baseline (targeting ≥ +10 percentage point uplift).
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};

export default App;
