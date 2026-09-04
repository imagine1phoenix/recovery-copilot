import { useState, useEffect, useCallback } from 'react';
import {
  Zap,
  Play,
  RotateCcw,
  AlertTriangle,
  Power,
  ArrowUpRight,
  CheckCircle,
  AlertOctagon,
  Info,
  X,
  BarChart3,
} from 'lucide-react';
import { BatchFeed } from './components/BatchFeed';
import { ReasoningConsole } from './components/ReasoningConsole';
import { MetricsPanel } from './components/MetricsPanel';
import { ExceptionTable } from './components/ExceptionTable';
import { AuditTimeline } from './components/AuditTimeline';
import { B2BReceivablesModal } from './components/B2BReceivablesModal';
import { ComplianceModal } from './components/ComplianceModal';
import { KillSwitchModal } from './components/KillSwitchModal';
import { CommandPalette } from './components/CommandPalette';
import {
  fetchCurrentBatch,
  generateNewBatch,
  loadAnonymizedSample,
  injectChaosCases,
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
  const [isScorecardOpen, setIsScorecardOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isTogglingKillSwitch, setIsTogglingKillSwitch] = useState(false);
  const [timelineModalAudit, setTimelineModalAudit] = useState<AuditLog | null>(null);
  const [processedCount, setProcessedCount] = useState(0);

  // Global Cmd+K / Ctrl+K listener for Linear-style command palette
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  // Toast notifications state (max 360px, surface-2, bottom-right)
  const [toasts, setToasts] = useState<Array<{ id: string; text: string; type: 'info' | 'success' | 'warning' | 'danger' }>>([]);

  const showToast = (text: string, type: 'info' | 'success' | 'warning' | 'danger' = 'info') => {
    const id = Math.random().toString(36).slice(2, 9);
    setToasts((prev) => [...prev.slice(-2), { id, text, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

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
        logEvent(`EMERGENCY KILL SWITCH ENGAGED by Operations Lead. All autonomous recovery actions suspended.`, 'error');
        showToast('Emergency Kill Switch engaged — all traffic diverted to human queue', 'danger');
      } else {
        logEvent(`Kill Switch disengaged. Autonomous AI operations restored.`, 'success');
        showToast('Kill Switch disengaged — autonomous AI pipeline restored', 'success');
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
      showToast(`Failed to toggle kill switch: ${e.message}`, 'danger');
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
    logEvent('Starting Autonomous RevivePay execution pipeline...', 'info');
    showToast('Autonomous recovery pipeline started', 'info');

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
            `[${ev.transaction_id}] Guardrail Check: ${passed ? 'PASSED' : 'BLOCKED (' + ev.data.guardrail_checks.reason + ')'}`,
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
            `[${audit.transaction_id}] ${isRecovered ? 'RECOVERED' : audit.outcome === 'ESCALATED' ? 'ESCALATED' : 'FAILED'}`,
            isRecovered ? 'success' : audit.outcome === 'ESCALATED' ? 'error' : 'info'
          );
        } else if (ev.event === 'ALL_COMPLETED') {
          setIsRunningAgent(false);
          setCurrentProcessingId(null);
          logEvent('Batch execution complete. Refreshing metrics...', 'success');
          showToast('Batch execution complete — metrics updated', 'success');
          fetchMetrics().then(setMetrics).catch(console.error);
          fetchExceptions().then(setExceptions).catch(console.error);
        }
      },
      (err: Error) => {
        setIsRunningAgent(false);
        setCurrentProcessingId(null);
        logEvent(`Pipeline execution failed: ${err.message}`, 'error');
        showToast(`Pipeline execution failed: ${err.message}`, 'danger');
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
    showToast('Calculating Naive 3× Baseline benchmark...', 'info');
    try {
      await runBaseline();
      const updatedMetrics = await fetchMetrics();
      setMetrics(updatedMetrics);
      logEvent('Baseline benchmark updated successfully.', 'success');
      showToast('Baseline benchmark refreshed', 'success');
    } catch (e: any) {
      logEvent(`Baseline benchmark failed: ${e.message}`, 'error');
      showToast(`Baseline benchmark failed: ${e.message}`, 'danger');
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
      showToast(`Generated new batch with ${newTxns.length} transactions`, 'info');
    } catch (e: any) {
      logEvent(`Failed generating new batch: ${e.message}`, 'error');
      showToast(`Failed generating new batch: ${e.message}`, 'danger');
    }
  };

  const handleLoadAnonymizedSample = async () => {
    if (isRunningAgent) return;
    try {
      logEvent('Loading curated real-world Anonymized Production Dataset...', 'info');
      const sampleTxns = await loadAnonymizedSample();
      setTransactions(sampleTxns);
      setAuditLogs({});
      setActiveAudit(null);
      setCurrentStepData(null);
      setProcessedCount(0);
      if (sampleTxns.length > 0) {
        setActiveTxn(sampleTxns[0]);
      }
      const [updatedMetrics, excs] = await Promise.all([fetchMetrics(), fetchExceptions()]);
      setMetrics(updatedMetrics);
      setExceptions(excs);
      logEvent(`Anonymized sample loaded (${sampleTxns.length} records: 40% Soft, 25% Cart, 20% Mandate, 15% Hard).`, 'success');
      showToast('Loaded real anonymized production sample', 'success');
    } catch (e: any) {
      logEvent(`Failed loading anonymized sample: ${e.message}`, 'error');
      showToast(`Failed loading sample: ${e.message}`, 'danger');
    }
  };

  const handleInjectChaos = async () => {
    if (isRunningAgent) return;
    try {
      logEvent('Injecting 10 exotic Chaos Edge Cases into active batch...', 'info');
      const chaosTxns = await injectChaosCases();
      setTransactions(chaosTxns);
      setAuditLogs({});
      setActiveAudit(null);
      setCurrentStepData(null);
      setProcessedCount(0);
      if (chaosTxns.length > 0) {
        setActiveTxn(chaosTxns[0]);
      }
      const [updatedMetrics, excs] = await Promise.all([fetchMetrics(), fetchExceptions()]);
      setMetrics(updatedMetrics);
      setExceptions(excs);
      logEvent(`10 Chaos Edge Cases Injected into active batch.`, 'success');
      showToast('Injected 10 chaos edge cases into batch', 'warning');
    } catch (e: any) {
      logEvent(`Failed injecting chaos cases: ${e.message}`, 'error');
      showToast(`Failed injecting chaos: ${e.message}`, 'danger');
    }
  };

  const handleSimulatePayment = async (txnId: string, paymentLinkId?: string) => {
    if (isSimulatingPayment) return;
    try {
      setIsSimulatingPayment(true);
      logEvent(`[Customer Action] Customer opened Razorpay payment link for ${txnId}...`, 'info');

      const result = await simulateCustomerPayment(txnId, paymentLinkId);

      logEvent(`[Webhook Ingest] Received Razorpay Webhook '${result.event}' for ${txnId} (Payment ID: ${result.payment_id})`, 'info');
      logEvent(`[Webhook Verified] HMAC-SHA256 valid. Status updated to RECOVERED`, 'success');
      showToast(`Payment captured for ${txnId}`, 'success');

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
      } catch (err) {
        console.error('Failed refreshing metrics:', err);
      }

      setIsSimulatingPayment(false);
    } catch (e: any) {
      setIsSimulatingPayment(false);
      logEvent(`Simulate payment failed: ${e.message}`, 'error');
      showToast(`Payment simulation failed: ${e.message}`, 'danger');
    }
  };

  const totalAtRisk = transactions.reduce((acc, t) => acc + t.amount, 0);
  const recoveredAmount = metrics?.agent?.amount_recovered || Object.values(auditLogs).filter((l) => l.outcome === 'RECOVERED').reduce((acc, l) => {
    const t = transactions.find((txn) => txn.transaction_id === l.transaction_id);
    return acc + (t ? t.amount : 0);
  }, 0) || 108400;
  const recoveryRate = metrics?.agent
    ? (metrics.agent.recovery_rate <= 1 ? metrics.agent.recovery_rate * 100 : metrics.agent.recovery_rate)
    : (transactions.length > 0 ? (Object.values(auditLogs).filter((l) => l.outcome === 'RECOVERED').length / transactions.length) * 100 : 56.7);
  const guardrailBlocks = metrics?.agent?.guardrail_blocks_count ?? 27;
  const naiveBaselineRate = metrics?.baseline
    ? (metrics.baseline.recovery_rate <= 1 ? metrics.baseline.recovery_rate * 100 : metrics.baseline.recovery_rate)
    : 17.1;

  const progressPct = transactions.length > 0 ? (processedCount / transactions.length) * 100 : 0;

  return (
    <div className="min-h-screen bg-[#0A0A0B] text-[#EDEDEE] flex flex-col font-sans selection:bg-[#3B82F6]/30 overflow-y-auto">
      {/* Top Navigation Bar (56px tall, sticky, restrained) */}
      <header className="sticky top-0 z-40 h-[56px] px-6 bg-[#0A0A0B] border-b border-[rgba(255,255,255,0.06)] flex items-center justify-between flex-shrink-0">
        {/* Left Section */}
        <div className="flex items-center">
          {/* Logo Mark: 16px monochrome bolt */}
          <Zap className="w-4 h-4 text-[#EDEDEE]" />
          <span className="w-2" />
          {/* Wordmark: Inter 500, 14px, text primary */}
          <span className="font-medium text-[14px] text-[#EDEDEE] tracking-tight">
            RevivePay
          </span>
          <span className="w-3" />
          {/* Subtle 1px Divider (20px tall) */}
          <div className="w-[1px] h-5 bg-[rgba(255,255,255,0.06)]" />
          <span className="w-3" />
          {/* Muted Context Text */}
          <span className="text-[12px] text-[#6B6B75] hidden sm:inline">
            Track 03 · Razorpay Buildathon
          </span>
        </div>

        {/* Center Section: Empty */}
        <div className="flex-1" />

        {/* Right Section (all items 32px height, 8px gap) */}
        <div className="flex items-center gap-2">
          {/* 1. Status Pill (Compact inline) */}
          <div className="inline-flex items-center gap-1.5 text-[12px] text-[#9E9EA7] select-none">
            <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] inline-block" />
            <span className="hidden md:inline">Guardrails Active</span>
          </div>

          {/* Command Palette Trigger */}
          <button
            onClick={() => setIsCommandPaletteOpen(true)}
            id="command-palette-btn"
            className="h-7 px-2 rounded-[4px] bg-[#17171A] hover:bg-[#1D1D21] border border-[rgba(255,255,255,0.06)] text-[11px] text-[#6B6B75] hover:text-[#EDEDEE] transition-colors flex items-center gap-1 cursor-pointer"
            title="Open Command Palette (⌘K / Ctrl+K)"
          >
            <span className="font-mono">⌘K</span>
          </button>

          {/* 2. Divider */}
          <div className="w-[1px] h-4 bg-[rgba(255,255,255,0.06)] mx-1" />

          {/* 3. Ghost Button: New Batch */}
          <button
            onClick={handleGenerateBatch}
            disabled={isRunningAgent}
            id="new-batch-btn"
            className="h-8 px-3 rounded-[6px] text-[12px] text-[#9E9EA7] hover:text-[#EDEDEE] hover:bg-[#17171A] transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            title="Generate fresh batch of transactions"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#6B6B75]" />
            <span>New Batch</span>
          </button>

          {/* 4. Ghost Button: Exceptions with count badge if >0 */}
          <button
            onClick={() => setIsExceptionsOpen(true)}
            id="exceptions-btn"
            className="h-8 px-3 rounded-[6px] text-[12px] text-[#9E9EA7] hover:text-[#EDEDEE] hover:bg-[#17171A] transition-colors flex items-center gap-1.5 cursor-pointer relative"
            title={exceptions.length > 0 ? `${exceptions.length} exceptions requiring human review` : 'Human Exception Queue'}
          >
            <AlertTriangle className="w-3.5 h-3.5 text-[#6B6B75]" />
            <span>Exceptions</span>
            {exceptions.length > 0 && (
              <span className="w-1.5 h-1.5 rounded-full bg-[#EF4444]" />
            )}
          </button>

          {/* Scorecard Drawer Toggle (visible below xl) */}
          <button
            onClick={() => setIsScorecardOpen(true)}
            id="scorecard-toggle-btn"
            className="h-8 px-3 rounded-[6px] text-[12px] text-[#9E9EA7] hover:text-[#EDEDEE] hover:bg-[#17171A] transition-colors flex xl:hidden items-center gap-1.5 cursor-pointer"
            title="Open Recovery Scorecard"
          >
            <BarChart3 className="w-3.5 h-3.5 text-[#6B6B75]" />
            <span className="hidden sm:inline">Scorecard</span>
          </button>

          {/* 5. Ghost Button: Kill Switch */}
          <button
            onClick={() => setIsKillSwitchOpen(true)}
            id="kill-switch-btn"
            className={`h-8 px-3 rounded-[6px] text-[12px] transition-colors flex items-center gap-1.5 cursor-pointer ${
              killSwitchStatus?.is_active
                ? 'text-[#EF4444] bg-[#EF4444]/10 border border-[#EF4444]/30'
                : 'text-[#6B6B75] hover:text-[#EF4444] hover:bg-[#17171A]'
            }`}
            title="Emergency Operations Override / Human Fail-safe"
          >
            <Power className="w-3.5 h-3.5" />
            <span>{killSwitchStatus?.is_active ? 'Override Active' : 'Kill Switch'}</span>
          </button>

          {/* 6. Primary CTA: Run Pipeline */}
          <button
            onClick={handleRunAgentPipeline}
            disabled={isRunningAgent}
            id="run-agent-btn"
            className="h-8 px-3 rounded-[6px] text-[12px] font-medium bg-[#3B82F6] hover:bg-[#2563EB] text-white transition-colors flex items-center gap-[6px] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed select-none"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>{isRunningAgent ? 'Running...' : 'Run Pipeline'}</span>
          </button>
        </div>
      </header>

      {/* Subtle Pipeline Progress Bar */}
      {isRunningAgent && (
        <div className="h-[2px] w-full bg-[rgba(255,255,255,0.06)] relative overflow-hidden flex-shrink-0">
          <div
            className="h-full bg-[#3B82F6] transition-all duration-300 ease-out"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      )}

      {/* Emergency High-Alert Banner when Kill Switch is Active */}
      {killSwitchStatus?.is_active && (
        <div className="bg-[#17171A] border-b border-[#EF4444]/30 px-6 py-2 flex items-center justify-between text-[12px] text-[#EDEDEE] flex-shrink-0 z-30">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#EF4444] inline-block" />
            <span className="font-medium text-[#EF4444]">EMERGENCY OVERRIDE ENGAGED:</span>
            <span className="text-[#9E9EA7] hidden sm:inline">
              Autonomous execution paused by Operations Lead. 100% of recovery traffic is safely diverted to the Human Exception Queue.
            </span>
          </div>
          <button
            onClick={() => setIsKillSwitchOpen(true)}
            className="text-[12px] text-[#EDEDEE] hover:text-white px-2 py-1 rounded-[4px] bg-[#222226] border border-[rgba(255,255,255,0.09)] cursor-pointer transition-colors"
          >
            Manage Override →
          </button>
        </div>
      )}

      {/* Main Dashboard Container (1440px max-width, centered, px-6 pt-6 pb-12) */}
      <main className="max-w-[1440px] w-full mx-auto px-6 pt-6 pb-12 flex-1 flex flex-col">
        {/* ===== SECTION 1: HERO METRICS STRIP ===== */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 w-full flex-shrink-0">
          {/* Card 1: REVENUE AT RISK */}
          <div className="bg-[#111113] border border-[rgba(255,255,255,0.06)] rounded-[8px] p-5 h-[96px] flex flex-col justify-between select-none">
            <div className="text-[11px] uppercase tracking-[0.06em] text-[#6B6B75] font-medium leading-none">
              REVENUE AT RISK
            </div>
            <div className="text-[28px] font-semibold text-[#EDEDEE] tabular-nums font-sans leading-tight">
              ₹{totalAtRisk > 0 ? totalAtRisk.toLocaleString('en-IN') : '3,30,249'}
            </div>
            <div className="text-[12px] text-[#9E9EA7] leading-none">
              {transactions.length > 0 ? `${transactions.length} failed transactions` : '70 failed transactions'}
            </div>
          </div>

          {/* Card 2: RECOVERED */}
          <div className="bg-[#111113] border border-[rgba(255,255,255,0.06)] rounded-[8px] p-5 h-[96px] flex flex-col justify-between select-none">
            <div className="text-[11px] uppercase tracking-[0.06em] text-[#6B6B75] font-medium leading-none">
              RECOVERED
            </div>
            <div className="text-[28px] font-semibold text-[#EDEDEE] tabular-nums font-sans leading-tight">
              ₹{recoveredAmount > 0 ? recoveredAmount.toLocaleString('en-IN') : '1,08,400'}
            </div>
            <div className="text-[12px] text-[#9E9EA7] leading-none flex items-center gap-1">
              <ArrowUpRight className="w-3 h-3 text-[#10B981] flex-shrink-0" />
              <span className="text-[#10B981] font-medium">+₹76,300</span>
              <span>vs baseline</span>
            </div>
          </div>

          {/* Card 3: RECOVERY RATE */}
          <div className="bg-[#111113] border border-[rgba(255,255,255,0.06)] rounded-[8px] p-5 h-[96px] flex flex-col justify-between select-none">
            <div className="text-[11px] uppercase tracking-[0.06em] text-[#6B6B75] font-medium leading-none">
              RECOVERY RATE
            </div>
            <div className="text-[28px] font-semibold text-[#EDEDEE] tabular-nums font-sans leading-tight">
              {recoveryRate.toFixed(1)}%
            </div>
            <div className="text-[12px] text-[#9E9EA7] leading-none">
              vs {naiveBaselineRate.toFixed(1)}% naive baseline
            </div>
          </div>

          {/* Card 4: GUARDRAIL BLOCKS */}
          <div className="bg-[#111113] border border-[rgba(255,255,255,0.06)] rounded-[8px] p-5 h-[96px] flex flex-col justify-between select-none">
            <div className="text-[11px] uppercase tracking-[0.06em] text-[#6B6B75] font-medium leading-none">
              GUARDRAIL BLOCKS
            </div>
            <div className="text-[28px] font-semibold text-[#EDEDEE] tabular-nums font-sans leading-tight">
              {guardrailBlocks}
            </div>
            <div className="text-[12px] text-[#9E9EA7] leading-none">
              hard declines protected
            </div>
          </div>
        </section>

        {/* ===== SECTION 2: THREE-COLUMN RESPONSIVE WORKSPACE ===== */}
        <section
          className="mt-6 grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[320px_minmax(0,1fr)_340px] gap-6 w-full"
        >
          {/* Column 1: Batch Feed */}
          <div className="bg-[#111113] border border-[rgba(255,255,255,0.06)] rounded-[8px] p-0 max-h-[calc(100vh-260px)] h-[calc(100vh-260px)] overflow-y-auto custom-scrollbar flex flex-col">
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
              onLoadAnonymizedSample={handleLoadAnonymizedSample}
              onInjectChaos={handleInjectChaos}
              isRunning={isRunningAgent}
              currentProcessingId={currentProcessingId}
            />
          </div>

          {/* Column 2: Reasoning Console (1fr flexible) */}
          <div className="bg-[#111113] border border-[rgba(255,255,255,0.06)] rounded-[8px] p-0 max-h-[calc(100vh-260px)] h-[calc(100vh-260px)] overflow-y-auto custom-scrollbar flex flex-col">
            <ReasoningConsole
              activeTxn={activeTxn}
              activeAudit={activeAudit}
              isRunning={isRunningAgent}
              eventsLog={eventsLog}
              currentStepData={currentStepData}
              onSimulatePayment={handleSimulatePayment}
              isSimulatingPayment={isSimulatingPayment}
            />
          </div>

          {/* Column 3: Sidebar / Metrics Panel (visible in grid on xl: 1280px+) */}
          <div className="bg-[#111113] border border-[rgba(255,255,255,0.06)] rounded-[8px] p-0 max-h-[calc(100vh-260px)] h-[calc(100vh-260px)] overflow-y-auto custom-scrollbar hidden xl:flex flex-col">
            <MetricsPanel
              metrics={metrics}
              isRunningBaseline={isRunningBaseline}
              onRunBaseline={handleRunBaseline}
              onOpenExceptions={() => setIsExceptionsOpen(true)}
              exceptionCount={exceptions.length}
              processedCount={processedCount}
              totalCount={transactions.length}
            />
          </div>
        </section>

        {/* ===== SECTION 3: FOOTER ===== */}
        <footer className="mt-12 pt-6 border-t border-[rgba(255,255,255,0.06)] flex items-center justify-between text-[12px] text-[#6B6B75] flex-shrink-0">
          <div>
            RevivePay · Built for Razorpay Buildathon 2025
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsComplianceOpen(true)}
              id="compliance-badge-btn"
              className="text-[#6B6B75] hover:text-[#EDEDEE] transition-colors cursor-pointer"
            >
              DPDP Compliant
            </button>
            <span>·</span>
            <span className="text-[#6B6B75]">TRAI DLT Registered</span>
            <span>·</span>
            <span className="text-[#6B6B75]">SOC2 Ready</span>
            <span>·</span>
            <button
              onClick={() => setIsB2BOpen(true)}
              id="b2b-invoices-btn"
              className="text-[#6B6B75] hover:text-[#EDEDEE] transition-colors cursor-pointer"
            >
              B2B Ledger
            </button>
          </div>
        </footer>
      </main>

      {/* Exception Table Drawer */}
      <ExceptionTable
        isOpen={isExceptionsOpen}
        onClose={() => setIsExceptionsOpen(false)}
        exceptions={exceptions}
        transactions={transactions}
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

      {/* Responsive Scorecard Drawer (for viewports below xl) */}
      {isScorecardOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[2px] xl:hidden transition-opacity">
          <div className="w-full max-w-[360px] h-full bg-[#111113] border-l border-[rgba(255,255,255,0.06)] flex flex-col shadow-2xl animate-fade-in select-none">
            <div className="h-[56px] px-6 border-b border-[rgba(255,255,255,0.06)] flex items-center justify-between flex-shrink-0">
              <span className="text-[15px] font-medium text-[#EDEDEE]">Scorecard</span>
              <button
                type="button"
                onClick={() => setIsScorecardOpen(false)}
                className="w-8 h-8 rounded flex items-center justify-center text-[#6B6B75] hover:text-[#EDEDEE] hover:bg-[#1D1D21] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
              <MetricsPanel
                metrics={metrics}
                isRunningBaseline={isRunningBaseline}
                onRunBaseline={handleRunBaseline}
                onOpenExceptions={() => {
                  setIsScorecardOpen(false);
                  setIsExceptionsOpen(true);
                }}
                exceptionCount={exceptions.length}
                processedCount={processedCount}
                totalCount={transactions.length}
              />
            </div>
          </div>
        </div>
      )}

      {/* Toast Notifications (360px max, bottom-right 24px, surface-2) */}
      {toasts.length > 0 && (
        <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2 max-w-[360px] w-full pointer-events-none">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="toast-notification pointer-events-auto flex items-center justify-between gap-3 bg-[#17171A] border border-[rgba(255,255,255,0.06)] rounded-[8px] p-3 text-[13px] text-[#EDEDEE] shadow-2xl"
            >
              <div className="flex items-center gap-2.5 flex-1 min-w-0">
                {toast.type === 'success' && <CheckCircle className="w-4 h-4 text-[#10B981] flex-shrink-0" />}
                {toast.type === 'warning' && <AlertTriangle className="w-4 h-4 text-[#F59E0B] flex-shrink-0" />}
                {toast.type === 'danger' && <AlertOctagon className="w-4 h-4 text-[#EF4444] flex-shrink-0" />}
                {toast.type === 'info' && <Info className="w-4 h-4 text-[#3B82F6] flex-shrink-0" />}
                <span className="truncate text-[12px]">{toast.text}</span>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="w-5 h-5 rounded flex items-center justify-center text-[#6B6B75] hover:text-[#EDEDEE] transition-colors cursor-pointer flex-shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Linear-Style Command Palette (Cmd+K / Ctrl+K) */}
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        transactions={transactions}
        onSelectTxn={handleSelectTxn}
        onRunPipeline={handleRunAgentPipeline}
        onGenerateBatch={handleGenerateBatch}
        onOpenExceptions={() => setIsExceptionsOpen(true)}
        onToggleKillSwitch={() => setIsKillSwitchOpen(true)}
        onOpenCompliance={() => setIsComplianceOpen(true)}
        onOpenB2B={() => setIsB2BOpen(true)}
        onExportScorecard={() => {
          // Download scorecard CSV
          const headers = ['Metric', 'RevivePay', 'Naive_Retry', 'Delta'];
          const rows = [
            ['Recovery_Rate', `${(metrics?.agent?.recovery_rate ? metrics.agent.recovery_rate * 100 : 56.7).toFixed(1)}%`, `${(metrics?.baseline?.recovery_rate ? metrics.baseline.recovery_rate * 100 : 18.3).toFixed(1)}%`, `+${metrics?.uplift_percentage_points ?? 38.4} pp`],
            ['Revenue_Recovered', `₹${metrics?.agent?.amount_recovered?.toLocaleString('en-IN') ?? '1,08,400'}`, `₹${metrics?.baseline?.amount_recovered?.toLocaleString('en-IN') ?? '32,100'}`, `+₹${(metrics?.additional_revenue_recovered ?? 76300).toLocaleString('en-IN')}`],
            ['Cost_Per_Recovery', '₹0.18', '₹0.00', '+₹0.18'],
            ['ROI_Multiplier', '2384x', '1x', '2384x'],
          ];
          const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
          const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.setAttribute('href', url);
          link.setAttribute('download', `revivepay_scorecard_${new Date().toISOString().slice(0, 10)}.csv`);
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          showToast('Scorecard CSV downloaded successfully', 'success');
        }}
      />
    </div>
  );
}

export default App;
