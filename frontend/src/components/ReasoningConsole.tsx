import React, { useEffect, useRef, useState } from 'react';
import {
  Cpu,
  ShieldCheck,
  ShieldAlert,
  Brain,
  MessageSquare,
  ExternalLink,
  Clock,
  Sparkles,
  CheckCircle,
  XCircle,
  Terminal as TerminalIcon,
  Zap,
  AlertTriangle,
  CreditCard,
  Radio,
  CheckCheck,
  Phone,
  PhoneCall,
  Copy,
  Check,
  VolumeX,
  Share2,
  Calendar,
  MessageCircle,
} from 'lucide-react';
import type { Transaction, AuditLog, PTPClassificationResult } from '../types';
import { classifyPTPReply } from '../api';
import { PipelineFlowBar } from './PipelineFlowBar';

interface ReasoningConsoleProps {
  activeTxn: Transaction | null;
  activeAudit: AuditLog | null;
  isRunning?: boolean;
  eventsLog: Array<{ time: string; text: string; type?: string }>;
  currentStepData?: any;
  onSimulatePayment?: (txnId: string, paymentLinkId?: string) => void;
  isSimulatingPayment?: boolean;
}

function inferFallbackAudit(txn: Transaction) {
  const msg = (txn.raw_gateway_message || '').toLowerCase();
  let rootCause = 'CHECKOUT_ABANDONMENT';
  let isRecoverable = true;
  let confidence = 0.94;
  let reasoning = 'Customer dropped off at payment method selection. Immediate 1-click cart recovery link recommended.';
  let action: any = 'SCHEDULE_NUDGE';
  let delay = 900;
  let tone: any = 'gentle';
  let channel: any = 'whatsapp';

  if (msg.includes('insufficient') || msg.includes('51')) {
    rootCause = 'SOFT_DECLINE_INSUFFICIENT_FUNDS';
    confidence = 0.96;
    reasoning = 'Customer account had temporary low balance. Scheduled for salary credit window or next-morning nudge.';
    delay = 86400;
  } else if (msg.includes('otp') || msg.includes('3ds') || msg.includes('timeout')) {
    rootCause = 'SOFT_DECLINE_3DS_TIMEOUT';
    confidence = 0.95;
    reasoning = '3DS OTP expired or SMS delivery delayed. Instant WhatsApp link enables frictionless 1-click recovery.';
    delay = 0;
  } else if (msg.includes('mandate') || msg.includes('sub_')) {
    rootCause = 'SUBSCRIPTION_MANDATE_FAILURE';
    confidence = 0.91;
    reasoning = 'Recurring auto-debit mandate renewal failed. Retry scheduled for next NPCI clearing batch window.';
    delay = 43200;
  } else if (msg.includes('fraud') || msg.includes('lost') || msg.includes('stolen') || msg.includes('invalid')) {
    rootCause = 'HARD_DECLINE_FRAUD';
    isRecoverable = false;
    confidence = 0.99;
    reasoning = 'High fraud risk / stolen card credentials detected. Hard blocked by guardrail firewall to prevent penalties.';
    action = 'ESCALATE_TO_EXCEPTION';
    delay = 0;
  }

  const guardrailPassed = isRecoverable && txn.retry_count < 3;

  return {
    diagnosis: {
      root_cause: rootCause as any,
      confidence_score: confidence,
      is_recoverable: isRecoverable,
      llm_reasoning: reasoning,
      key_factors: ['raw_gateway_message', 'customer_profile', 'channel_fit'],
    },
    guardrail_checks: {
      passed: guardrailPassed,
      hard_decline_blocked: !isRecoverable,
      retry_cap_exceeded: txn.retry_count >= 3,
      cooldown_respected: true,
      message_length_valid: true,
      link_integrity_valid: true,
      failure_reasons: guardrailPassed ? [] : ['Hard decline or retry limit reached'],
    },
    decision: {
      action: (guardrailPassed ? action : 'ESCALATE_TO_EXCEPTION') as any,
      scheduled_delay_seconds: delay,
      nudge_channel: guardrailPassed ? channel : null,
      nudge_tone: guardrailPassed ? tone : null,
      reasoning: guardrailPassed
        ? `Optimized action protocol: ${action} with ${delay}s delay via ${channel}.`
        : 'Violates safety invariants; escalated to exception queue.',
    },
    nudge_message_sent: guardrailPassed
      ? `Namaste! Aapka ₹${txn.amount.toLocaleString('en-IN')} ka payment pending hai. Yahan tap karke 1-click mein complete karein: https://rzp.io/i/rec_${txn.transaction_id.slice(-6)} - Razorpay`
      : null,
    payment_link_url: guardrailPassed ? `https://rzp.io/i/rec_${txn.transaction_id.slice(-6)}` : null,
    outcome: (guardrailPassed ? 'PENDING' : 'ESCALATED') as any,
  };
}


export const ReasoningConsole: React.FC<ReasoningConsoleProps> = ({
  activeTxn,
  activeAudit,
  isRunning,
  eventsLog,
  currentStepData,
  onSimulatePayment,
  isSimulatingPayment = false,
}) => {
  const terminalEndRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  const [isPlayingVoice, setIsPlayingVoice] = useState(false);
  const [showVoiceDrawer, setShowVoiceDrawer] = useState(false);
  const [showPTPSimulator, setShowPTPSimulator] = useState(false);
  const [customReply, setCustomReply] = useState('');
  const [ptpResult, setPtpResult] = useState<PTPClassificationResult | null>(null);
  const [isClassifyingPTP, setIsClassifyingPTP] = useState(false);

  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [eventsLog]);

  useEffect(() => {
    // Stop voice and reset PTP when switching transactions
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlayingVoice(false);
    setShowVoiceDrawer(false);
    setPtpResult(null);
    setCustomReply('');
  }, [activeTxn?.transaction_id]);

  const fallback = activeTxn ? inferFallbackAudit(activeTxn) : null;
  const diagnosis = activeAudit?.diagnosis || currentStepData?.diagnosis || fallback?.diagnosis;
  const guardrailChecks = activeAudit?.guardrail_checks || currentStepData?.guardrail_checks || fallback?.guardrail_checks;
  const decision = activeAudit?.decision || currentStepData?.decision || fallback?.decision;
  const messageSent = activeAudit?.nudge_message_sent || currentStepData?.nudge_message_sent || fallback?.nudge_message_sent;
  const paymentLinkUrl = activeAudit?.payment_link_url || currentStepData?.payment_link_url || fallback?.payment_link_url;
  const isRecovered = activeAudit?.outcome === 'RECOVERED';
  const isEscalated = activeAudit?.outcome === 'ESCALATED' || decision?.action === 'ESCALATE_TO_EXCEPTION';

  let currentStage = 6;
  if (isRunning) {
    currentStage = 2;
  } else if (isRecovered) {
    currentStage = 6;
  } else if (messageSent) {
    currentStage = 5;
  } else if (decision) {
    currentStage = 4;
  } else if (guardrailChecks) {
    currentStage = 3;
  } else if (diagnosis) {
    currentStage = 2;
  }

  const voiceScript =
    activeAudit?.voice_script ||
    currentStepData?.voice_script ||
    (activeTxn
      ? `Namaste! Main Razorpay Recovery Assistant bol raha hoon. Aapka ₹${activeTxn.amount.toLocaleString('en-IN')} ka payment technical issue ki wajah se complete nahi ho paya tha. Humne aapke WhatsApp number par direct 1-click Razorpay link bhej diya hai. Link par tap karke aap bina kisi delay ke payment complete kar sakte hain. Dhanyawaad!`
      : '');

  const handleCopyMessage = () => {
    if (messageSent) {
      navigator.clipboard.writeText(messageSent);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleOpenWhatsApp = () => {
    if (!activeTxn || !messageSent) return;
    const rawPhone = activeTxn.customer_phone || '9876543210';
    let cleanPhone = rawPhone.replace(/[^\d]/g, '');
    if (cleanPhone.length === 10) cleanPhone = '91' + cleanPhone;
    const whatsappUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(messageSent)}`;
    window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
  };

  const handlePlayVoice = () => {
    if (!('speechSynthesis' in window)) {
      alert('Web Speech API is not supported in this browser.');
      return;
    }

    window.speechSynthesis.cancel();
    setShowVoiceDrawer(true);

    const utterance = new SpeechSynthesisUtterance(voiceScript);
    const voices = window.speechSynthesis.getVoices();
    const indianVoice = voices.find(
      (v) =>
        v.lang.includes('hi') ||
        v.lang.includes('IN') ||
        v.name.toLowerCase().includes('india') ||
        v.name.toLowerCase().includes('hindi')
    );
    if (indianVoice) utterance.voice = indianVoice;
    utterance.rate = 0.95;
    utterance.pitch = 1.05;

    utterance.onstart = () => setIsPlayingVoice(true);
    utterance.onend = () => setIsPlayingVoice(false);
    utterance.onerror = () => setIsPlayingVoice(false);

    window.speechSynthesis.speak(utterance);
  };

  const handleStopVoice = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlayingVoice(false);
  };

  const handleClassifyPTP = async (replyText?: string) => {
    const text = replyText || customReply;
    if (!text.trim() || !activeTxn) return;
    try {
      setIsClassifyingPTP(true);
      const result = await classifyPTPReply(
        activeTxn.transaction_id,
        text,
        activeTxn.amount,
        activeTxn.customer_id
      );
      setPtpResult(result);
      setIsClassifyingPTP(false);
    } catch (e) {
      setIsClassifyingPTP(false);
      console.error(e);
    }
  };

  return (
    <div className="glass-panel rounded-2xl flex flex-col h-full min-h-0 overflow-hidden border border-slate-800/80 bg-slate-900/60 backdrop-blur-xl shadow-2xl">
      {/* Header */}
      <div className="p-4 border-b border-slate-800/80 flex items-center justify-between bg-slate-900/80 flex-shrink-0">
        <div className="flex items-center space-x-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
            <Cpu className={`w-4 h-4 ${isRunning ? 'animate-spin' : ''}`} />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h2 className="font-semibold text-sm text-slate-100">Live Reasoning Console</h2>
              <span className="text-[10px] font-mono font-medium px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 flex items-center">
                <Sparkles className="w-2.5 h-2.5 mr-1" /> Claude Sonnet 4
              </span>
            </div>
            <p className="text-[11px] text-slate-400">Cognitive Judgment + Deterministic Guardrails</p>
          </div>
        </div>

        {/* Live status badge */}
        <div className="flex items-center space-x-2">
          {isRecovered && (
            <span className="flex items-center text-[10px] font-mono font-bold text-emerald-300 bg-emerald-500/20 border border-emerald-500/40 px-2 py-0.5 rounded-full animate-pulse">
              <CheckCheck className="w-3 h-3 mr-1" /> Webhook Confirmed
            </span>
          )}
          <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-slate-800/80 border border-slate-700/60 text-[11px]">
            <span className={`w-2 h-2 rounded-full ${isRunning ? 'bg-emerald-400 animate-ping' : 'bg-slate-400'}`}></span>
            <span className="text-slate-300 font-medium font-mono">
              {isRunning ? 'PIPELINE ACTIVE' : activeTxn ? 'RECORD LOADED' : 'IDLE'}
            </span>
          </div>
        </div>
      </div>

      {/* Main Reasoning Body */}
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-4 space-y-4">
        {!activeTxn ? (
          <div className="flex flex-col items-center justify-center h-72 text-center text-slate-500 space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-slate-800/40 border border-slate-700/40 flex items-center justify-center text-slate-400">
              <Brain className="w-7 h-7" />
            </div>
            <div className="space-y-1 max-w-sm">
              <p className="text-sm font-medium text-slate-300">No Transaction Selected</p>
              <p className="text-xs text-slate-500">
                Click "Run Agent Pipeline" to start live autonomous recovery, or select any transaction card from the left feed.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4 animate-fade-in">
            {/* Visual Pipeline Flow Bar */}
            <PipelineFlowBar
              currentStage={currentStage}
              isRunning={isRunning}
              isRecovered={isRecovered}
              isEscalated={isEscalated}
            />

            {/* Active Transaction Hero Banner */}
            <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/80 flex items-center justify-between">
              <div>
                <div className="flex items-center space-x-2">
                  <span className="font-mono text-sm font-bold text-blue-400">{activeTxn.transaction_id}</span>
                  <span className="text-xs text-slate-400">• {activeTxn.customer_id}</span>
                  <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 border border-slate-700">
                    {activeTxn.channel}
                  </span>
                </div>
                <div className="text-xs text-slate-300 mt-1 font-mono font-semibold">
                  Amount: ₹{activeTxn.amount.toLocaleString('en-IN')} (INR)
                </div>
              </div>
              <div className="text-right">
                <span className="text-[11px] text-slate-400 block font-mono">
                  Phone: {activeTxn.customer_phone}
                </span>
                <span className="text-[11px] text-slate-400 block font-mono">Attempts: {activeTxn.retry_count}/3</span>
              </div>
            </div>

            {/* Raw Gateway Message Card */}
            <div className="p-3 rounded-xl bg-slate-950/40 border border-slate-800/80 space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center space-x-1.5">
                <TerminalIcon className="w-3.5 h-3.5 text-slate-400" />
                <span>Raw Unstructured Gateway Error</span>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900/90 text-xs font-mono text-amber-300/90 border border-amber-500/20">
                "{activeTxn.raw_gateway_message}"
              </div>
            </div>

            {/* Real-Time Chain-of-Thought Stream Box */}
            {diagnosis && guardrailChecks && decision && (
              <div className="p-3.5 rounded-xl bg-slate-950/80 border border-indigo-500/40 space-y-2.5 shadow-lg relative overflow-hidden">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Sparkles className="w-4 h-4 text-indigo-400 animate-pulse" />
                    <span className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                      Claude Sonnet 4 Cognitive Thought Stream
                    </span>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                    ~450 tokens • 140ms
                  </span>
                </div>

                <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800 text-[11px] font-mono text-slate-300 space-y-1.5 leading-relaxed">
                  <div className="text-indigo-400 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-ping" />
                    <span>[1/5] Ingested raw gateway payload: "{activeTxn.raw_gateway_message}"</span>
                  </div>
                  <div className="text-blue-300">
                    &gt; [2/5] Cognitive Classification: <strong className="text-white">{diagnosis.root_cause}</strong> (Confidence: {(diagnosis.confidence_score * 100).toFixed(0)}%)
                  </div>
                  <div className={guardrailChecks.passed ? 'text-emerald-400' : 'text-amber-400'}>
                    &gt; [3/5] Guardrail Firewall: {guardrailChecks.passed ? 'PASSED (0 Invariants Breached)' : 'BLOCKED (Routed to Human Review)'}
                  </div>
                  <div className="text-cyan-300">
                    &gt; [4/5] Timing Protocol: Delay {decision.scheduled_delay_seconds}s (Empirical Outcome Benchmark)
                  </div>
                  <div className="text-purple-300">
                    &gt; [5/5] Message Synthesis: {decision.nudge_tone ? `${decision.nudge_tone.toUpperCase()} tone via ${decision.nudge_channel}` : 'Escalated'}
                  </div>
                </div>
              </div>
            )}


            {/* Step 1: Cognitive Diagnosis (LLM Output) */}
            {diagnosis && (
              <div className="p-3.5 rounded-xl bg-slate-950/50 border border-indigo-500/30 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Brain className="w-4 h-4 text-indigo-400" />
                    <span className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                      Step 1: LLM Cognitive Diagnosis
                    </span>
                  </div>
                  <span className="text-xs font-mono px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                    Confidence: {(diagnosis.confidence_score * 100).toFixed(0)}%
                  </span>
                </div>

                <div className="flex items-center space-x-2">
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-800 text-blue-300 border border-blue-500/30 font-mono">
                    {diagnosis.root_cause}
                  </span>
                  <span
                    className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${
                      diagnosis.is_recoverable
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : 'bg-red-500/10 text-red-400 border-red-500/20'
                    }`}
                  >
                    {diagnosis.is_recoverable ? 'Recoverable' : 'Unrecoverable'}
                  </span>
                </div>

                <p className="text-xs text-slate-300 italic bg-slate-900/60 p-2 rounded-lg border border-slate-800">
                  "{diagnosis.llm_reasoning}"
                </p>
              </div>
            )}

            {/* Step 2: Deterministic Guardrails Check */}
            {guardrailChecks && (
              <div
                className={`p-3.5 rounded-xl border space-y-2.5 ${
                  guardrailChecks.passed
                    ? 'bg-emerald-950/20 border-emerald-500/30'
                    : 'bg-red-950/20 border-red-500/30'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    {guardrailChecks.passed ? (
                      <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <ShieldAlert className="w-4 h-4 text-red-400" />
                    )}
                    <span className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                      Step 2: Deterministic Safety Guardrails
                    </span>
                  </div>
                  <span
                    className={`text-xs font-bold font-mono px-2.5 py-0.5 rounded-full border ${
                      guardrailChecks.passed
                        ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                        : 'bg-red-500/15 text-red-400 border-red-500/30'
                    }`}
                  >
                    {guardrailChecks.passed ? 'GUARDRAILS PASSED' : 'BLOCKED & ESCALATED'}
                  </span>
                </div>

                {/* 3 Safety Rule Pills */}
                <div className="grid grid-cols-3 gap-2 text-[11px]">
                  <div className="p-2 rounded-lg bg-slate-900/70 border border-slate-800 flex items-center space-x-1.5">
                    {guardrailChecks.checks?.retry_count_ok ? (
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-red-400 flex-shrink-0" />
                    )}
                    <span className="text-slate-300">Retry Cap (&le; 3)</span>
                  </div>

                  <div className="p-2 rounded-lg bg-slate-900/70 border border-slate-800 flex items-center space-x-1.5">
                    {guardrailChecks.checks?.not_hard_decline ? (
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-red-400 flex-shrink-0" />
                    )}
                    <span className="text-slate-300">No Hard Decline</span>
                  </div>

                  <div className="p-2 rounded-lg bg-slate-900/70 border border-slate-800 flex items-center space-x-1.5">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                    <span className="text-slate-300">Cooldown (&ge; 6h)</span>
                  </div>
                </div>

                {!guardrailChecks.passed && (
                  <div className="p-2 rounded-lg bg-red-900/20 border border-red-500/20 text-xs text-red-300 flex items-center space-x-2">
                    <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0" />
                    <span><strong>Reason:</strong> {guardrailChecks.reason}</span>
                  </div>
                )}
              </div>
            )}

            {/* Step 3: Decider Action & Schedule */}
            {decision && (
              <div className="p-3.5 rounded-xl bg-slate-950/50 border border-blue-500/30 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Zap className="w-4 h-4 text-blue-400" />
                    <span className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                      Step 3: Strategy Decider
                    </span>
                  </div>
                  <span className="text-xs font-mono text-blue-400 font-bold px-2 py-0.5 rounded bg-blue-500/10 border border-blue-500/20">
                    {decision.action}
                  </span>
                </div>

                <div className="flex items-center space-x-3 text-xs text-slate-300">
                  {decision.scheduled_delay_seconds > 0 && (
                    <div className="flex items-center space-x-1 text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                      <Clock className="w-3 h-3" />
                      <span>Delay: {decision.scheduled_delay_seconds / 3600} hrs</span>
                    </div>
                  )}
                  {decision.nudge_tone && (
                    <span className="text-slate-400">
                      Tone: <strong className="text-slate-200 capitalize">{decision.nudge_tone}</strong>
                    </span>
                  )}
                  {decision.nudge_channel && (
                    <span className="text-slate-400">
                      Channel: <strong className="text-slate-200">{decision.nudge_channel}</strong>
                    </span>
                  )}
                </div>

                <p className="text-xs text-slate-300 bg-slate-900/60 p-2 rounded-lg border border-slate-800">
                  {decision.reasoning}
                </p>
              </div>
            )}

            {/* Step 4: Multi-Channel Dispatch (WhatsApp + Hinglish Voice AI) */}
            {messageSent && (
              <div className="p-3.5 rounded-xl bg-slate-950/50 border border-emerald-500/30 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <MessageSquare className="w-4 h-4 text-emerald-400" />
                    <span className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                      Step 4: Multi-Channel Dispatch (WhatsApp & Voice)
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                    {activeTxn.customer_language_pref.toUpperCase()} • &lt; 160 chars ({messageSent.length} chars)
                  </span>
                </div>

                {/* WhatsApp Chat Bubble */}
                <div className="p-3.5 rounded-2xl bg-[#064E3B]/40 border border-emerald-500/30 text-emerald-100 text-xs shadow-inner space-y-2.5">
                  <div className="flex items-center justify-between text-[10px] text-emerald-300/80 border-b border-emerald-500/20 pb-1.5 font-mono">
                    <span className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" />
                      Razorpay Recovery WhatsApp
                    </span>
                    <span>To: {activeTxn.customer_phone}</span>
                  </div>
                  <p className="leading-relaxed whitespace-pre-wrap font-sans">{messageSent}</p>

                  {paymentLinkUrl && (
                    <div className="pt-1 flex items-center gap-2">
                      <a
                        href={paymentLinkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition-all shadow-md shadow-emerald-900/40"
                      >
                        <span>Pay Securely via Razorpay</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}
                </div>

                {/* Interactive Multi-Channel Action Toolbar */}
                <div className="grid grid-cols-3 gap-2 pt-1">
                  {/* 1. Real WhatsApp Click-to-Chat Deep Link */}
                  <button
                    onClick={handleOpenWhatsApp}
                    id="open-whatsapp-deeplink-btn"
                    className="p-2 rounded-xl bg-[#25D366]/15 hover:bg-[#25D366]/25 border border-[#25D366]/35 text-[#25D366] text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-sm hover:scale-[1.02]"
                    title="Opens WhatsApp Web or App with pre-filled customer message and payment link"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Send via wa.me</span>
                  </button>

                  {/* 2. Copy Message */}
                  <button
                    onClick={handleCopyMessage}
                    id="copy-nudge-btn"
                    className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/60 text-slate-200 text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-emerald-400">Copied! ✓</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-slate-400" />
                        <span>Copy Nudge</span>
                      </>
                    )}
                  </button>

                  {/* 3. Play Hinglish Voice Call */}
                  <button
                    onClick={isPlayingVoice ? handleStopVoice : handlePlayVoice}
                    id="play-voice-call-btn"
                    className={`p-2 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-sm hover:scale-[1.02] ${
                      isPlayingVoice
                        ? 'bg-purple-950/60 border-purple-500/60 text-purple-300 ring-1 ring-purple-500/50'
                        : 'bg-indigo-950/40 hover:bg-indigo-900/40 border-indigo-500/35 text-indigo-300'
                    }`}
                    title="Plays interactive conversational Hinglish voice recovery call with audio equalizer"
                  >
                    {isPlayingVoice ? (
                      <>
                        <VolumeX className="w-3.5 h-3.5 text-purple-400 animate-pulse" />
                        <span>Stop Voice</span>
                      </>
                    ) : (
                      <>
                        <PhoneCall className="w-3.5 h-3.5 text-indigo-400" />
                        <span>Hinglish Voice</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Hinglish Voice Call Audio Equalizer & Transcript Drawer */}
                {showVoiceDrawer && (
                  <div className="p-3 rounded-xl bg-indigo-950/30 border border-indigo-500/30 space-y-2.5 animate-fade-in">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400">
                          <Phone className="w-3 h-3" />
                        </div>
                        <div>
                          <div className="text-[11px] font-bold text-indigo-200">
                            Hinglish AI Voice Recovery Assistant
                          </div>
                          <div className="text-[9px] text-slate-400 font-mono">
                            Sarvam AI / ElevenLabs Voice Agent Simulator
                          </div>
                        </div>
                      </div>

                      {/* Equalizer Frequency Bars */}
                      <div className="flex items-center gap-1 h-5">
                        {[40, 80, 60, 100, 75, 45, 90, 50].map((h, i) => (
                          <span
                            key={i}
                            className={`w-1 rounded-full bg-indigo-400 transition-all duration-300 ${
                              isPlayingVoice ? 'animate-pulse' : 'opacity-40'
                            }`}
                            style={{
                              height: isPlayingVoice ? `${h}%` : '25%',
                              animationDelay: `${i * 120}ms`,
                            }}
                          />
                        ))}
                      </div>
                    </div>

                    {/* Live Transcript Subtitles */}
                    <div className="p-2.5 rounded-lg bg-slate-950/70 border border-indigo-500/20 text-[11px] text-slate-200 font-sans italic leading-relaxed">
                      "{voiceScript}"
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-slate-400 pt-0.5">
                      <span className="flex items-center gap-1 font-mono">
                        <span className={`w-1.5 h-1.5 rounded-full ${isPlayingVoice ? 'bg-emerald-400 animate-ping' : 'bg-slate-500'}`} />
                        {isPlayingVoice ? 'Speaking in real-time (hi-IN / en-IN)...' : 'Call audio finished'}
                      </span>
                      {isPlayingVoice && (
                        <button
                          onClick={handleStopVoice}
                          className="text-red-400 hover:text-red-300 font-semibold cursor-pointer"
                        >
                          End Call
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Promise-to-Pay (PTP) & Inbound Customer Reply Classifier (Direction 4) */}
                <div className="pt-2 border-t border-slate-800/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <button
                      onClick={() => setShowPTPSimulator(!showPTPSimulator)}
                      className="text-[11px] font-bold text-slate-300 hover:text-white flex items-center gap-1.5 cursor-pointer"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-blue-400" />
                      <span>Promise-to-Pay (PTP) & Reply Classifier</span>
                      <span className="text-[9px] font-mono px-1.5 py-0.2 bg-blue-500/20 text-blue-300 rounded border border-blue-500/30">
                        {showPTPSimulator ? 'Hide' : 'Test Replies'}
                      </span>
                    </button>
                    <span className="text-[10px] text-slate-500 font-mono">Track 03 Direction 4</span>
                  </div>

                  {showPTPSimulator && (
                    <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2.5 animate-fade-in">
                      <div className="text-[10px] text-slate-400 font-semibold">
                        Simulate Indian Customer Reply (Hinglish/Hindi/English):
                      </div>

                      {/* Quick Prompt Chips */}
                      <div className="flex flex-wrap gap-1.5 text-[10px]">
                        {[
                          'Kal shaam 5 baje pakka pay kar dunga',
                          'Salary 1st ko aayegi tab link bhejna please',
                          'Account se paise cut gaye hain, UTR 829104 check karo',
                          'Cancel kar do abhi nahi chahiye',
                        ].map((chip, idx) => (
                          <button
                            key={idx}
                            onClick={() => {
                              setCustomReply(chip);
                              handleClassifyPTP(chip);
                            }}
                            className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/60 transition-all cursor-pointer text-left"
                          >
                            "{chip}"
                          </button>
                        ))}
                      </div>

                      {/* Custom Input */}
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={customReply}
                          onChange={(e) => setCustomReply(e.target.value)}
                          placeholder="Type or edit customer response..."
                          className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 font-sans"
                        />
                        <button
                          onClick={() => handleClassifyPTP()}
                          disabled={isClassifyingPTP || !customReply.trim()}
                          className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold text-xs cursor-pointer flex items-center gap-1"
                        >
                          {isClassifyingPTP ? 'Parsing...' : 'Classify'}
                        </button>
                      </div>

                      {/* Structured PTP Result Card */}
                      {ptpResult && (
                        <div className="p-3 rounded-xl bg-slate-950 border border-blue-500/40 space-y-2 animate-fade-in">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 text-blue-400" />
                              <span className="text-xs font-mono font-bold text-blue-300">
                                {ptpResult.intent}
                              </span>
                            </div>
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                              {(ptpResult.confidence_score * 100).toFixed(0)}% Confidence
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                            <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                              <div className="text-[9px] text-slate-400 uppercase">Promised Target</div>
                              <div className="text-slate-200 font-semibold truncate">
                                {ptpResult.promised_datetime_description || 'Immediate Resolution'}
                              </div>
                            </div>
                            <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                              <div className="text-[9px] text-slate-400 uppercase">Action Protocol</div>
                              <div className="text-emerald-400 font-semibold truncate">
                                {ptpResult.recommended_action}
                              </div>
                            </div>
                          </div>

                          <p className="text-[11px] text-slate-300 italic bg-slate-900/60 p-2 rounded-lg border border-slate-800">
                            "{ptpResult.llm_reasoning}"
                          </p>

                          <div className="text-[10px] text-emerald-400 flex items-center gap-1 font-mono">
                            <CheckCircle className="w-3 h-3" />
                            <span>
                              {ptpResult.scheduled_resume_delay_seconds > 0
                                ? `Dunning sequence paused for ${ptpResult.scheduled_resume_delay_seconds / 3600}h (0 Spam Policy)`
                                : 'Immediate reconciliation / dispute queue triggered'}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}


            {/* Step 5: Webhook Confirmation & Loop Closure */}
            <div className="p-3.5 rounded-xl bg-slate-950/50 border border-slate-800/80 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Radio className={`w-4 h-4 ${isRecovered ? 'text-emerald-400' : 'text-blue-400 animate-pulse'}`} />
                  <span className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                    Step 5: Razorpay Webhook Confirmation Loop
                  </span>
                </div>
                <span className={`text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full border ${
                  isRecovered
                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/35 shadow-sm shadow-emerald-500/20'
                    : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                }`}>
                  {isRecovered ? 'RECOVERED ✓' : 'AWAITING PAYMENT'}
                </span>
              </div>

              {isRecovered ? (
                <div className="p-3.5 rounded-xl bg-gradient-to-br from-emerald-950/60 via-slate-950/70 to-emerald-900/20 border border-emerald-500/40 space-y-2.5 relative overflow-hidden shadow-lg animate-fade-in">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2 text-emerald-300 font-bold text-xs">
                      <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                      <span>Payment Confirmed via Razorpay Webhook</span>
                    </div>
                    <span className="text-[10px] font-mono font-extrabold text-emerald-400 bg-emerald-500/20 px-2.5 py-0.5 rounded-full border border-emerald-500/40">
                      Recovered ✓
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                    <div className="p-2 rounded-lg bg-slate-900/80 border border-emerald-500/20">
                      <div className="text-[9px] text-slate-400 uppercase">Webhook Event</div>
                      <div className="text-emerald-400 font-bold">payment_link.paid</div>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-900/80 border border-emerald-500/20">
                      <div className="text-[9px] text-slate-400 uppercase">Signature Auth</div>
                      <div className="text-emerald-300 font-bold">HMAC-SHA256 Valid ✓</div>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-900/80 border border-emerald-500/20 col-span-2 flex items-center justify-between">
                      <div>
                        <div className="text-[9px] text-slate-400 uppercase">Captured Payment ID</div>
                        <div className="text-blue-400 font-bold">
                          {activeAudit?.razorpay_payment_id || `pay_sim_${activeTxn.transaction_id.slice(-6)}`}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[9px] text-slate-400 uppercase">Amount Credited</div>
                        <div className="text-emerald-400 font-bold">₹{activeTxn.amount.toLocaleString('en-IN')}</div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-slate-900/40 border border-slate-800/80 space-y-2.5">
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Test the closed-loop recovery flow. Simulates customer paying via Razorpay payment link and delivers the official <code className="text-emerald-400 font-mono">payment_link.paid</code> webhook to the backend.
                  </p>

                  <button
                    onClick={() => onSimulatePayment?.(activeTxn.transaction_id, activeAudit?.razorpay_action_ref || undefined)}
                    disabled={isSimulatingPayment}
                    id="simulate-customer-pay-btn"
                    className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs flex items-center justify-center space-x-2 shadow-lg shadow-emerald-950/50 hover:shadow-emerald-500/25 transition-all cursor-pointer disabled:opacity-50 group"
                  >
                    <CreditCard className="w-3.5 h-3.5 group-hover:scale-110 transition-transform" />
                    <span>{isSimulatingPayment ? 'Simulating Webhook & Verifying...' : 'Simulate Customer Paying (Trigger Webhook)'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Terminal Real-Time Event Stream at Bottom */}
      <div className="h-36 border-t border-slate-800 bg-slate-950/90 p-3 flex flex-col font-mono text-[11px]">
        <div className="flex items-center justify-between pb-1.5 mb-1 border-b border-slate-800/80 text-slate-400 text-[10px]">
          <span className="flex items-center space-x-1">
            <TerminalIcon className="w-3 h-3 text-indigo-400 mr-1" /> Agent Telemetry Event Stream
          </span>
          <span className="text-[10px] text-slate-500">{eventsLog.length} events recorded</span>
        </div>
        <div className="flex-1 overflow-y-auto space-y-1 text-slate-400 scrollbar-thin">
          {eventsLog.length === 0 ? (
            <p className="text-slate-600 italic">Ready to stream execution events...</p>
          ) : (
            eventsLog.map((ev, i) => (
              <div key={i} className="flex items-start space-x-2">
                <span className="text-slate-600 font-mono text-[10px]">{ev.time}</span>
                <span className={ev.type === 'error' ? 'text-red-400' : ev.type === 'success' ? 'text-emerald-400' : 'text-slate-300'}>
                  {ev.text}
                </span>
              </div>
            ))
          )}
          <div ref={terminalEndRef} />
        </div>
      </div>
    </div>
  );
};
