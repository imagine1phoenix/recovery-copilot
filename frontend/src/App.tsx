import { useState, useEffect, useCallback } from 'react';
import {
  Zap,
  Play,
  RotateCcw,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import { BatchFeed } from './components/BatchFeed';
import { ReasoningConsole } from './components/ReasoningConsole';
import { MetricsPanel } from './components/MetricsPanel';
import { ExceptionTable } from './components/ExceptionTable';
import { AuditTimeline } from './components/AuditTimeline';
import {
  fetchCurrentBatch,
  generateNewBatch,
  fetchMetrics,
  fetchAllAuditLogs,
  fetchAuditLog,
  fetchExceptions,
  runBaseline,
  streamAgentExecution,
} from './api';
import type { Transaction, AuditLog, ComparisonMetrics, AgentStreamEvent } from './types';

export function App() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [auditLogs, setAuditLogs] = useState<Record<string, AuditLog>>({});
  const [metrics, setMetrics] = useState<ComparisonMetrics | null>(null);
  const [exceptions, setExceptions] = useState<AuditLog[]>([]);

  const [activeTxn, setActiveTxn] = useState<Transaction | null>(null);
  const [activeAudit, setActiveAudit] = useState<AuditLog | null>(null);
  const [currentProcessingId, setCurrentProcessingId] = useState<string | null>(null);
  const [currentStepData, setCurrentStepData] = useState<any>(null);

  const [eventsLog, setEventsLog] = useState<Array<{ time: string; text: string; type?: string }>>([]);
  const [isRunningAgent, setIsRunningAgent] = useState(false);
  const [isRunningBaseline, setIsRunningBaseline] = useState(false);
  const [isExceptionsOpen, setIsExceptionsOpen] = useState(false);
  const [timelineModalAudit, setTimelineModalAudit] = useState<AuditLog | null>(null);

  const logEvent = (text: string, type: 'info' | 'success' | 'error' = 'info') => {
    const time = new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setEventsLog((prev) => [...prev.slice(-100), { time, text, type }]);
  };

  // Initial load
  const loadInitialData = useCallback(async () => {
    try {
      const txns = await fetchCurrentBatch();
      setTransactions(txns);
      if (txns.length > 0) {
        setActiveTxn(txns[0]);
      }

      // Try loading any existing audit logs & metrics
      const [allLogs, compMetrics, excs] = await Promise.allSettled([
        fetchAllAuditLogs(),
        fetchMetrics(),
        fetchExceptions(),
      ]);

      if (allLogs.status === 'fulfilled' && allLogs.value.length > 0) {
        const logMap: Record<string, AuditLog> = {};
        allLogs.value.forEach((l) => (logMap[l.transaction_id] = l));
        setAuditLogs(logMap);
        if (txns.length > 0 && logMap[txns[0].transaction_id]) {
          setActiveAudit(logMap[txns[0].transaction_id]);
        }
      }

      if (compMetrics.status === 'fulfilled') {
        setMetrics(compMetrics.value);
      }

      if (excs.status === 'fulfilled') {
        setExceptions(excs.value);
      }

      logEvent(`Batch loaded: ${txns.length} transactions ready.`);
    } catch (e: any) {
      logEvent(`Error loading initial batch: ${e.message}`, 'error');
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Handle selecting a transaction from batch feed
  const handleSelectTxn = async (txn: Transaction) => {
    setActiveTxn(txn);
    const existingAudit = auditLogs[txn.transaction_id];
    if (existingAudit) {
      setActiveAudit(existingAudit);
    } else {
      setActiveAudit(null);
      setCurrentStepData(null);
      try {
        const fetched = await fetchAuditLog(txn.transaction_id);
        setActiveAudit(fetched);
      } catch {
        // Not yet audited
      }
    }
  };

  // Trigger Live Agent Pipeline SSE Stream
  const handleRunAgentPipeline = () => {
    if (isRunningAgent) return;
    setIsRunningAgent(true);
    setCurrentProcessingId(null);
    setCurrentStepData(null);
    logEvent('🚀 Starting Autonomous Recovery Copilot execution pipeline...', 'info');

    streamAgentExecution(
      (ev: AgentStreamEvent) => {
        if (ev.event === 'START') {
          logEvent(`Pipeline initiated for ${ev.data.total_transactions} transactions.`, 'info');
        } else if (ev.event === 'STEP_DETECT') {
          setCurrentProcessingId(ev.transaction_id || null);
          const txn = transactions.find((t) => t.transaction_id === ev.transaction_id);
          if (txn) setActiveTxn(txn);
          setCurrentStepData(ev.data);
          logEvent(`[${ev.transaction_id}] Ingested failure: ${ev.data.raw_gateway_message}`, 'info');
        } else if (ev.event === 'STEP_DIAGNOSE') {
          setCurrentStepData((prev: any) => ({ ...prev, diagnosis: ev.data.diagnosis }));
          logEvent(
            `[${ev.transaction_id}] Claude Diagnosed: ${ev.data.diagnosis.root_cause} (Conf: ${(ev.data.diagnosis.confidence_score * 100).toFixed(0)}%)`,
            'info'
          );
        } else if (ev.event === 'STEP_GUARDRAIL') {
          setCurrentStepData((prev: any) => ({ ...prev, guardrail_checks: ev.data.guardrail_checks }));
          const passed = ev.data.guardrail_checks.passed;
          logEvent(
            `[${ev.transaction_id}] Guardrail Check: ${passed ? 'PASSED ✅' : 'BLOCKED 🛑 (' + ev.data.guardrail_checks.reason + ')'}`,
            passed ? 'info' : 'error'
          );
        } else if (ev.event === 'STEP_DECIDE') {
          setCurrentStepData((prev: any) => ({ ...prev, decision: ev.data.decision }));
          logEvent(`[${ev.transaction_id}] Strategy: ${ev.data.decision.action} (${ev.data.decision.reasoning})`, 'info');
        } else if (ev.event === 'STEP_NUDGE') {
          setCurrentStepData((prev: any) => ({ ...prev, nudge_template: ev.data.nudge_template }));
        } else if (ev.event === 'STEP_EXECUTE') {
          setCurrentStepData((prev: any) => ({
            ...prev,
            razorpay_action_ref: ev.data.razorpay_action_ref,
            payment_link_url: ev.data.payment_link_url,
            nudge_message_sent: ev.data.nudge_message_sent,
          }));
          if (ev.data.payment_link_url) {
            logEvent(`[${ev.transaction_id}] Razorpay Link: ${ev.data.payment_link_url}`, 'info');
          }
        } else if (ev.event === 'TXN_COMPLETED') {
          const audit: AuditLog = ev.data.audit_log;
          setAuditLogs((prev) => ({ ...prev, [audit.transaction_id]: audit }));
          if (activeTxn?.transaction_id === audit.transaction_id) {
            setActiveAudit(audit);
          }
          const isRecovered = audit.outcome === 'RECOVERED';
          logEvent(
            `[${audit.transaction_id}] ${isRecovered ? '🎉 RECOVERED' : audit.outcome === 'ESCALATED' ? '⚠️ ESCALATED' : '❌ FAILED'}`,
            isRecovered ? 'success' : audit.outcome === 'ESCALATED' ? 'error' : 'info'
          );
        } else if (ev.event === 'ALL_COMPLETED') {
          setIsRunningAgent(false);
          setCurrentProcessingId(null);
          logEvent('🏁 Batch execution complete. Refreshing metrics and exceptions...', 'success');
          fetchMetrics().then(setMetrics).catch(console.error);
          fetchExceptions().then(setExceptions).catch(console.error);
        }
      },
      (err: Error) => {
        setIsRunningAgent(false);
        setCurrentProcessingId(null);
        logEvent(`Pipeline execution failed: ${err.message}`, 'error');
      },
      () => {
        setIsRunningAgent(false);
        setCurrentProcessingId(null);
        fetchMetrics().then(setMetrics).catch(console.error);
        fetchExceptions().then(setExceptions).catch(console.error);
      }
    );
  };

  // Run Naive Baseline
  const handleRunBaseline = async () => {
    if (isRunningBaseline) return;
    setIsRunningBaseline(true);
    logEvent('Running Naive 3x Immediate Retry Baseline control benchmark...', 'info');
    try {
      await runBaseline();
      const updatedMetrics = await fetchMetrics();
      setMetrics(updatedMetrics);
      logEvent('Baseline benchmark updated successfully.', 'success');
    } catch (e: any) {
      logEvent(`Baseline benchmark failed: ${e.message}`, 'error');
    } finally {
      setIsRunningBaseline(false);
    }
  };

  // Generate Fresh Batch
  const handleGenerateBatch = async () => {
    if (isRunningAgent) return;
    try {
      logEvent('Generating fresh 60-transaction synthetic batch...', 'info');
      const newTxns = await generateNewBatch();
      setTransactions(newTxns);
      setAuditLogs({});
      setActiveAudit(null);
      setCurrentStepData(null);
      if (newTxns.length > 0) {
        setActiveTxn(newTxns[0]);
      }
      const [updatedMetrics, excs] = await Promise.all([fetchMetrics(), fetchExceptions()]);
      setMetrics(updatedMetrics);
      setExceptions(excs);
      logEvent(`Fresh batch ready (${newTxns.length} records).`, 'success');
    } catch (e: any) {
      logEvent(`Failed generating new batch: ${e.message}`, 'error');
    }
  };

  const totalAtRisk = transactions.reduce((acc, t) => acc + t.amount, 0);

  return (
    <div className="min-h-screen bg-[#0B0F19] text-slate-100 flex flex-col font-sans selection:bg-blue-500/30">
      {/* Top Cockpit App Bar */}
      <header className="border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-40 px-6 py-3.5 flex items-center justify-between">
        {/* Brand & Track */}
        <div className="flex items-center space-x-3.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 via-indigo-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-blue-500/20 text-white">
            <Zap className="w-5 h-5 fill-current" />
          </div>
          <div>
            <div className="flex items-center space-x-2.5">
              <h1 className="text-base font-bold tracking-tight text-white flex items-center">
                Recovery Copilot
              </h1>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-400 border border-blue-500/30 font-semibold">
                Track 03 • Autonomous AI Agent
              </span>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-semibold flex items-center space-x-1">
                <ShieldCheck className="w-3 h-3 mr-1" />
                Deterministic Guardrails Active
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Autonomous failed payment recovery for Indian merchants powered by Claude Sonnet 4 & Razorpay
            </p>
          </div>
        </div>

        {/* Global Stats & Controls */}
        <div className="flex items-center space-x-3">
          {/* Total At Risk Pill */}
          <div className="hidden lg:flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs">
            <span className="text-slate-400">At Risk:</span>
            <span className="font-mono font-bold text-amber-400">₹{totalAtRisk.toLocaleString('en-IN')}</span>
          </div>

          {/* Action Buttons */}
          <button
            onClick={handleRunAgentPipeline}
            disabled={isRunningAgent}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-lg flex items-center space-x-2 ${
              isRunningAgent
                ? 'bg-blue-600/50 text-blue-200 cursor-not-allowed border border-blue-500/40 animate-pulse'
                : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-blue-500/25 border border-blue-400/40 active:scale-95'
            }`}
          >
            <Play className={`w-4 h-4 fill-current ${isRunningAgent ? 'animate-spin' : ''}`} />
            <span>{isRunningAgent ? 'Pipeline Streaming...' : 'Run Agent Pipeline'}</span>
          </button>

          <button
            onClick={handleGenerateBatch}
            disabled={isRunningAgent}
            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 text-xs font-semibold transition-all flex items-center space-x-1.5"
            title="Generate Fresh 60 Synthetic Transactions"
          >
            <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
            <span>New Batch</span>
          </button>

          <button
            onClick={() => setIsExceptionsOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-red-950/40 hover:bg-red-900/50 text-red-300 border border-red-500/30 text-xs font-semibold transition-all flex items-center space-x-1.5"
          >
            <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
            <span>Exceptions ({exceptions.length})</span>
          </button>
        </div>
      </header>

      {/* Main 3-Column Cockpit Workspace */}
      <main className="flex-1 p-5 grid grid-cols-12 gap-5 max-w-[1720px] w-full mx-auto overflow-hidden h-[calc(100vh-68px)]">
        {/* Column 1: Batch Feed (30% / 4 Cols) */}
        <section className="col-span-12 md:col-span-4 lg:col-span-3 h-full">
          <BatchFeed
            transactions={transactions}
            auditLogs={auditLogs}
            activeTxnId={activeTxn?.transaction_id || null}
            onSelectTxn={(txn) => {
              handleSelectTxn(txn);
              const audit = auditLogs[txn.transaction_id];
              if (audit) {
                setTimelineModalAudit(audit);
              }
            }}
            isRunning={isRunningAgent}
            currentProcessingId={currentProcessingId}
          />
        </section>

        {/* Column 2: Reasoning Console (42% / 5 Cols) */}
        <section className="col-span-12 md:col-span-8 lg:col-span-5 h-full">
          <ReasoningConsole
            activeTxn={activeTxn}
            activeAudit={activeAudit}
            isRunning={isRunningAgent}
            eventsLog={eventsLog}
            currentStepData={currentStepData}
          />
        </section>

        {/* Column 3: Metrics & Comparison Panel (28% / 4 Cols) */}
        <section className="col-span-12 lg:col-span-4 h-full">
          <MetricsPanel
            metrics={metrics}
            isRunningBaseline={isRunningBaseline}
            onRunBaseline={handleRunBaseline}
            onOpenExceptions={() => setIsExceptionsOpen(true)}
            exceptionCount={exceptions.length}
          />
        </section>
      </main>

      {/* Exception Table Bottom Drawer */}
      <ExceptionTable
        isOpen={isExceptionsOpen}
        onClose={() => setIsExceptionsOpen(false)}
        exceptions={exceptions}
        onSelectAudit={(audit) => {
          setIsExceptionsOpen(false);
          setTimelineModalAudit(audit);
          const txn = transactions.find((t) => t.transaction_id === audit.transaction_id);
          if (txn) handleSelectTxn(txn);
        }}
      />

      {/* Audit Timeline Modal Drilldown */}
      <AuditTimeline
        audit={timelineModalAudit}
        transaction={transactions.find((t) => t.transaction_id === timelineModalAudit?.transaction_id)}
        onClose={() => setTimelineModalAudit(null)}
      />
    </div>
  );
}

export default App;
