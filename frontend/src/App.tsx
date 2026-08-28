import { useState, useEffect, useCallback } from 'react';
import {
  Zap,
  Play,
  RotateCcw,
  ShieldCheck,
  AlertTriangle,
  Activity,
  TrendingUp,
  Database,
  Building2,
  AlertOctagon,
  Power,
} from 'lucide-react';
import { BatchFeed } from './components/BatchFeed';
import { ReasoningConsole } from './components/ReasoningConsole';
import { MetricsPanel } from './components/MetricsPanel';
import { ExceptionTable } from './components/ExceptionTable';
import { AuditTimeline } from './components/AuditTimeline';
import { B2BReceivablesModal } from './components/B2BReceivablesModal';
import { ComplianceModal } from './components/ComplianceModal';
import { KillSwitchModal } from './components/KillSwitchModal';
import {
  fetchCurrentBatch,
  generateNewBatch,
  fetchMetrics,
  fetchAllAuditLogs,
  fetchAuditLog,
  fetchExceptions,
  runBaseline,
  streamAgentExecution,
  simulateCustomerPayment,
  fetchKillSwitchStatus,
  toggleKillSwitch,
} from './api';
import type { Transaction, AuditLog, ComparisonMetrics, AgentStreamEvent, KillSwitchStatus } from './types';

export function App() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [auditLogs, setAuditLogs] = useState<Record<string, AuditLog>>({});
  const [metrics, setMetrics] = useState<ComparisonMetrics | null>(null);
  const [exceptions, setExceptions] = useState<AuditLog[]>([]);
  const [killSwitchStatus, setKillSwitchStatus] = useState<KillSwitchStatus | null>(null);

  const [activeTxn, setActiveTxn] = useState<Transaction | null>(null);
  const [activeAudit, setActiveAudit] = useState<AuditLog | null>(null);
  const [currentProcessingId, setCurrentProcessingId] = useState<string | null>(null);
  const [currentStepData, setCurrentStepData] = useState<any>(null);

  const [eventsLog, setEventsLog] = useState<Array<{ time: string; text: string; type?: string }>>([]);
  const [isRunningAgent, setIsRunningAgent] = useState(false);
  const [isRunningBaseline, setIsRunningBaseline] = useState(false);
  const [isSimulatingPayment, setIsSimulatingPayment] = useState(false);
  const [isExceptionsOpen, setIsExceptionsOpen] = useState(false);
  const [isB2BOpen, setIsB2BOpen] = useState(false);
  const [isComplianceOpen, setIsComplianceOpen] = useState(false);
  const [isKillSwitchOpen, setIsKillSwitchOpen] = useState(false);
  const [isTogglingKillSwitch, setIsTogglingKillSwitch] = useState(false);
  const [timelineModalAudit, setTimelineModalAudit] = useState<AuditLog | null>(null);
  const [processedCount, setProcessedCount] = useState(0);

  const logEvent = (text: string, type: 'info' | 'success' | 'error' = 'info') => {
    const time = new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setEventsLog((prev) => [...prev.slice(-100), { time, text, type }]);
  };

  const loadInitialData = useCallback(async () => {
    try {
      const txns = await fetchCurrentBatch();
      setTransactions(txns);
      if (txns.length > 0) {
        setActiveTxn(txns[0]);
      }

      const [allLogs, compMetrics, excs, ksStatus] = await Promise.allSettled([
        fetchAllAuditLogs(),
        fetchMetrics(),
        fetchExceptions(),
        fetchKillSwitchStatus(),
      ]);

      if (ksStatus.status === 'fulfilled') {
        setKillSwitchStatus(ksStatus.value);
      }

      if (allLogs.status === 'fulfilled' && allLogs.value.length > 0) {
        const logMap: Record<string, AuditLog> = {};
        allLogs.value.forEach((l) => (logMap[l.transaction_id] = l));
        setAuditLogs(logMap);
        setProcessedCount(allLogs.value.length);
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

      logEvent(`Batch loaded: ${txns.length} transactions ready for recovery.`);
    } catch (e: any) {
      logEvent(`Error loading initial batch: ${e.message}`, 'error');
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  const handleToggleKillSwitch = async (active: boolean, reason?: string) => {
    try {
      setIsTogglingKillSwitch(true);
      const res = await toggleKillSwitch(active, reason);
      setKillSwitchStatus(res);
      if (active) {
        logEvent(`🚨 EMERGENCY KILL SWITCH ENGAGED by Operations Lead. All autonomous recovery actions suspended.`, 'error');
      } else {
        logEvent(`✅ Kill Switch disengaged. Autonomous AI operations restored.`, 'success');
      }
      const [updatedExcs, updatedLogs, updatedMetrics] = await Promise.allSettled([
        fetchExceptions(),
        fetchAllAuditLogs(),
        fetchMetrics(),
      ]);
      if (updatedExcs.status === 'fulfilled') setExceptions(updatedExcs.value);
      if (updatedMetrics.status === 'fulfilled') setMetrics(updatedMetrics.value);
      if (updatedLogs.status === 'fulfilled' && updatedLogs.value.length > 0) {
        const logMap: Record<string, AuditLog> = {};
        updatedLogs.value.forEach((l) => (logMap[l.transaction_id] = l));
        setAuditLogs(logMap);
      }
      setIsTogglingKillSwitch(false);
    } catch (e: any) {
      setIsTogglingKillSwitch(false);
      logEvent(`Failed to toggle kill switch: ${e.message}`, 'error');
    }
  };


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

  const handleRunAgentPipeline = () => {
    if (isRunningAgent) return;
    setIsRunningAgent(true);
    setCurrentProcessingId(null);
    setCurrentStepData(null);
    setProcessedCount(0);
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
          setProcessedCount((c) => c + 1);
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
          logEvent('🏁 Batch execution complete. Refreshing metrics...', 'success');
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

  const handleGenerateBatch = async () => {
    if (isRunningAgent) return;
    try {
      logEvent('Generating fresh 60-transaction synthetic batch...', 'info');
      const newTxns = await generateNewBatch();
      setTransactions(newTxns);
      setAuditLogs({});
      setActiveAudit(null);
      setCurrentStepData(null);
      setProcessedCount(0);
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

  const handleSimulatePayment = async (txnId: string, paymentLinkId?: string) => {
    if (isSimulatingPayment) return;
    try {
      setIsSimulatingPayment(true);
      logEvent(`💳 [Customer Action] Customer opened Razorpay payment link for ${txnId}...`, 'info');

      const result = await simulateCustomerPayment(txnId, paymentLinkId);

      logEvent(`⚡ [Webhook Ingest] Received Razorpay Webhook '${result.event}' for ${txnId} (Payment ID: ${result.payment_id})`, 'info');
      logEvent(`✅ [Webhook Verified] HMAC-SHA256 valid. Status updated to RECOVERED ✓`, 'success');

      if (result.audit_log) {
        setAuditLogs((prev) => ({
          ...prev,
          [txnId]: result.audit_log,
        }));
        if (activeTxn?.transaction_id === txnId) {
          setActiveAudit(result.audit_log);
        }
      }

      // Refresh metrics
      try {
        const updatedMetrics = await fetchMetrics();
        setMetrics(updatedMetrics);
        const excs = await fetchExceptions();
        setExceptions(excs);
      } catch {
        // Ignore
      }

      setIsSimulatingPayment(false);
    } catch (err: any) {
      setIsSimulatingPayment(false);
      logEvent(`❌ Webhook simulation failed: ${err.message}`, 'error');
    }
  };

  const totalAtRisk = transactions.reduce((acc, t) => acc + t.amount, 0);
  const recoveredCount = Object.values(auditLogs).filter((l) => l.outcome === 'RECOVERED').length;
  const progressPct = transactions.length > 0 ? (processedCount / transactions.length) * 100 : 0;

  return (
    <div className="h-screen max-h-screen overflow-hidden bg-[#080C14] text-slate-100 flex flex-col font-sans selection:bg-blue-500/30">
      {/* Top Cockpit Header */}
      <header className="gradient-border border-b border-slate-800/60 bg-slate-950/90 backdrop-blur-xl sticky top-0 z-40 px-5 py-0 flex flex-col flex-shrink-0">
        <div className="flex items-center justify-between h-[58px]">
          {/* Brand */}
          <div className="flex items-center space-x-3">
            <div className="relative w-9 h-9 flex-shrink-0">
              {/* Spinning ring behind logo */}
              <div className="absolute inset-0 rounded-xl bg-gradient-to-tr from-blue-600 via-indigo-500 to-cyan-400 opacity-20 spin-slow rounded-full" />
              <div className="relative w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 via-indigo-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-blue-500/30">
                <Zap className="w-4.5 h-4.5 fill-current text-white w-[18px] h-[18px]" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-[15px] font-extrabold tracking-tight text-white">
                  Recovery Copilot
                </h1>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-blue-500/12 text-blue-400 border border-blue-500/25 font-semibold hidden sm:inline-flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-400 inline-block" />
                  Track 03 • Razorpay Buildathon
                </span>
                <button
                  onClick={() => setIsComplianceOpen(true)}
                  id="compliance-badge-btn"
                  className="text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-semibold hidden md:inline-flex items-center gap-1.5 cursor-pointer transition-all hover:scale-[1.02] shadow-sm shadow-emerald-500/10"
                  title="Click to view statutory DPDP Act 2023, TRAI DLT, and RBI Tokenization Compliance framework"
                >
                  <ShieldCheck className="w-3 h-3 text-emerald-400" />
                  <span>🛡️ DPDP + TRAI DLT Compliant</span>
                </button>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5 leading-none hidden sm:block">
                Autonomous failed payment recovery · Claude Sonnet 4 · Razorpay
              </p>
            </div>
          </div>

          {/* Live stats row */}
          <div className="flex items-center gap-2">
            {/* Stats Pills */}
            <div className="hidden lg:flex items-center gap-2 mr-1">
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900/80 border border-slate-800 text-[11px]">
                <Database className="w-3 h-3 text-slate-500" />
                <span className="text-slate-500">Batch:</span>
                <span className="font-mono font-bold text-slate-200">{transactions.length} Txns</span>
              </div>
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900/80 border border-slate-800 text-[11px]">
                <TrendingUp className="w-3 h-3 text-amber-500" />
                <span className="text-slate-500">At Risk:</span>
                <span className="font-mono font-bold text-amber-400">₹{totalAtRisk.toLocaleString('en-IN')}</span>
              </div>
              {recoveredCount > 0 && (
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-950/40 border border-emerald-500/25 text-[11px]">
                  <Activity className="w-3 h-3 text-emerald-500" />
                  <span className="text-emerald-400/70">Recovered:</span>
                  <span className="font-mono font-bold text-emerald-400">{recoveredCount}</span>
                </div>
              )}
            </div>

            {/* Buttons */}
            <button
              onClick={handleRunAgentPipeline}
              disabled={isRunningAgent}
              id="run-agent-btn"
              className={`px-4 py-2 rounded-xl text-[12px] font-bold transition-all flex items-center gap-2 ${
                isRunningAgent
                  ? 'bg-blue-600/40 text-blue-300 cursor-not-allowed border border-blue-500/30'
                  : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-lg shadow-blue-500/20 border border-blue-400/30 active:scale-95'
              }`}
            >
              <Play className={`w-3.5 h-3.5 fill-current ${isRunningAgent ? 'animate-pulse' : ''}`} />
              <span>{isRunningAgent ? 'Streaming...' : 'Run Agent Pipeline'}</span>
            </button>

            <button
              onClick={handleGenerateBatch}
              disabled={isRunningAgent}
              id="new-batch-btn"
              className="px-3.5 py-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-slate-300 border border-slate-800 text-[12px] font-semibold transition-all flex items-center gap-1.5 disabled:opacity-50"
              title="Generate Fresh 60 Synthetic Transactions"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
              <span className="hidden sm:inline">New Batch</span>
            </button>

            <button
              onClick={() => setIsExceptionsOpen(true)}
              id="exceptions-btn"
              className="px-3.5 py-2 rounded-xl bg-red-950/30 hover:bg-red-900/40 text-red-300 border border-red-500/25 text-[12px] font-semibold transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
              <span className="hidden sm:inline">Exceptions</span>
              {exceptions.length > 0 && (
                <span className="w-5 h-5 rounded-full bg-red-500/30 text-red-300 text-[10px] font-bold flex items-center justify-center border border-red-500/30">
                  {exceptions.length}
                </span>
              )}
            </button>

            {/* B2B Receivables Chaser Button (Direction 2) */}
            <button
              onClick={() => setIsB2BOpen(true)}
              id="b2b-invoices-btn"
              className="px-3.5 py-2 rounded-xl bg-indigo-950/40 hover:bg-indigo-900/50 text-indigo-300 border border-indigo-500/30 text-[12px] font-semibold transition-all flex items-center gap-1.5 cursor-pointer"
              title="Track 03 Direction 2: Corporate B2B Invoices & Dunning"
            >
              <Building2 className="w-3.5 h-3.5 text-indigo-400" />
              <span className="hidden md:inline">B2B Invoices</span>
            </button>

            {/* Emergency Kill Switch Button (Layer 4 Safety) */}
            <button
              onClick={() => setIsKillSwitchOpen(true)}
              id="kill-switch-btn"
              className={`px-3 py-2 rounded-xl text-[12px] font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                killSwitchStatus?.is_active
                  ? 'bg-red-600/30 hover:bg-red-600/40 text-red-200 border border-red-500/80 shadow-lg shadow-red-950/60 animate-pulse'
                  : 'bg-slate-900/80 hover:bg-red-950/30 text-slate-300 hover:text-red-300 border border-slate-800 hover:border-red-500/40'
              }`}
              title="Layer 4 Safety: Emergency Kill Switch (Human Override)"
            >
              {killSwitchStatus?.is_active ? (
                <>
                  <AlertOctagon className="w-3.5 h-3.5 text-red-400" />
                  <span>🚨 KILL SWITCH ACTIVE</span>
                </>
              ) : (
                <>
                  <Power className="w-3.5 h-3.5 text-red-400" />
                  <span className="hidden sm:inline">Kill Switch</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Progress bar shown when pipeline is running */}
        {isRunningAgent && (
          <div className="h-0.5 w-full bg-slate-800/60 relative overflow-hidden">
            <div
              className="absolute left-0 top-0 h-full bg-gradient-to-r from-blue-600 via-indigo-500 to-cyan-400 transition-all duration-500 ease-out"
              style={{ width: `${progressPct}%` }}
            />
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent shimmer" />
          </div>
        )}
      </header>

      {/* Emergency High-Alert Banner when Kill Switch is Active */}
      {killSwitchStatus?.is_active && (
        <div className="bg-gradient-to-r from-red-950 via-red-900/90 to-red-950 border-b border-red-500/50 px-5 py-2 flex items-center justify-between text-xs text-red-200 animate-fade-in shadow-xl flex-shrink-0 z-30">
          <div className="flex items-center gap-2 font-mono">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping flex-shrink-0" />
            <strong className="text-white font-black tracking-wider uppercase">
              🚨 EMERGENCY OVERRIDE ENGAGED:
            </strong>
            <span className="hidden sm:inline text-red-300">
              Autonomous execution frozen by Operations Lead. 100% of recovery traffic is being safely diverted to Human Exception Queue.
            </span>
            <span className="sm:hidden text-red-300">Traffic rerouted to Human Review.</span>
          </div>
          <button
            onClick={() => setIsKillSwitchOpen(true)}
            className="text-[11px] font-mono font-bold px-2.5 py-1 rounded bg-red-500/30 hover:bg-red-500/50 text-white border border-red-400/40 cursor-pointer transition-all flex items-center gap-1 flex-shrink-0 ml-2"
          >
            <span>Override Console</span>
            <span>&rarr;</span>
          </button>
        </div>
      )}

      {/* Main 3-Column Cockpit */}
      <main className="flex-1 min-h-0 p-4 grid grid-cols-12 gap-4 max-w-[1800px] w-full mx-auto overflow-hidden">
        {/* Column 1: Batch Feed (3 cols) */}
        <section className={`col-span-12 md:col-span-4 lg:col-span-3 h-full min-h-0 flex flex-col overflow-hidden ${isRunningAgent ? 'agent-active-glow rounded-2xl' : ''}`}>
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
            onSimulatePayment={handleSimulatePayment}
            isRunning={isRunningAgent}
            currentProcessingId={currentProcessingId}
          />
        </section>

        {/* Column 2: Reasoning Console (5 cols) */}
        <section className="col-span-12 md:col-span-8 lg:col-span-5 h-full min-h-0 flex flex-col overflow-hidden">
          <ReasoningConsole
            activeTxn={activeTxn}
            activeAudit={activeAudit}
            isRunning={isRunningAgent}
            eventsLog={eventsLog}
            currentStepData={currentStepData}
            onSimulatePayment={handleSimulatePayment}
            isSimulatingPayment={isSimulatingPayment}
          />
        </section>

        {/* Column 3: Metrics Panel (4 cols) */}
        <section className="col-span-12 lg:col-span-4 h-full min-h-0 flex flex-col overflow-hidden">
          <MetricsPanel
            metrics={metrics}
            isRunningBaseline={isRunningBaseline}
            onRunBaseline={handleRunBaseline}
            onOpenExceptions={() => setIsExceptionsOpen(true)}
            exceptionCount={exceptions.length}
            processedCount={processedCount}
            totalCount={transactions.length}
          />
        </section>
      </main>

      {/* Exception Table Drawer */}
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

      {/* B2B Receivables & Invoices Modal (Direction 2) */}
      <B2BReceivablesModal
        isOpen={isB2BOpen}
        onClose={() => setIsB2BOpen(false)}
      />

      {/* Compliance & Regulatory Framework Modal */}
      <ComplianceModal
        isOpen={isComplianceOpen}
        onClose={() => setIsComplianceOpen(false)}
      />

      {/* Emergency Kill Switch Modal (Layer 4 Safety) */}
      <KillSwitchModal
        isOpen={isKillSwitchOpen}
        onClose={() => setIsKillSwitchOpen(false)}
        status={killSwitchStatus}
        onToggle={handleToggleKillSwitch}
        isToggling={isTogglingKillSwitch}
      />

      {/* Audit Timeline Modal */}
      <AuditTimeline
        audit={timelineModalAudit}
        transaction={transactions.find((t) => t.transaction_id === timelineModalAudit?.transaction_id)}
        onClose={() => setTimelineModalAudit(null)}
      />
    </div>
  );
}

export default App;
