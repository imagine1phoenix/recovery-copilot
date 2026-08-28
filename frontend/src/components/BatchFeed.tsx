import React, { useState } from 'react';
import {
  Search,
  Filter,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  Repeat,
  IndianRupee,
  ChevronRight,
  CreditCard,
} from 'lucide-react';
import type { Transaction, AuditLog } from '../types';

interface BatchFeedProps {
  transactions: Transaction[];
  auditLogs: Record<string, AuditLog>;
  activeTxnId: string | null;
  onSelectTxn: (txn: Transaction) => void;
  onSimulatePayment?: (txnId: string, paymentLinkId?: string) => void;
  isRunning?: boolean;
  currentProcessingId: string | null;
}

type FilterType = 'ALL' | 'SOFT' | 'HARD' | 'ABANDON' | 'SUB' | 'RECOVERED' | 'ESCALATED';

const FILTER_TABS: { id: FilterType; label: string; color?: string }[] = [
  { id: 'ALL', label: 'All' },
  { id: 'SOFT', label: 'Soft' },
  { id: 'HARD', label: 'Hard' },
  { id: 'ABANDON', label: 'Cart' },
  { id: 'SUB', label: 'Sub' },
  { id: 'RECOVERED', label: '✓ Recovered' },
  { id: 'ESCALATED', label: '⚠ Escalated' },
];

const getCategory = (txn: Transaction): 'SOFT' | 'HARD' | 'ABANDON' | 'SUB' => {
  if (txn.status === 'abandoned') return 'ABANDON';
  if (txn.channel === 'subscription') return 'SUB';
  const msg = txn.raw_gateway_message.toUpperCase();
  if (
    msg.includes('STOLEN') || msg.includes('FRAUD') || msg.includes('RISK') ||
    msg.includes('INVALID') || msg.includes('EXPIRED') || msg.includes('CVV') ||
    msg.includes('LUHN') || msg.includes('INACTIVE')
  ) return 'HARD';
  return 'SOFT';
};

const CATEGORY_STYLE: Record<string, { dot: string; bg: string; text: string }> = {
  SOFT: { dot: 'bg-blue-400', bg: 'bg-blue-500/8', text: 'text-blue-400' },
  HARD: { dot: 'bg-red-400', bg: 'bg-red-500/8', text: 'text-red-400' },
  ABANDON: { dot: 'bg-amber-400', bg: 'bg-amber-500/8', text: 'text-amber-400' },
  SUB: { dot: 'bg-purple-400', bg: 'bg-purple-500/8', text: 'text-purple-400' },
};

export const BatchFeed: React.FC<BatchFeedProps> = ({
  transactions,
  auditLogs,
  activeTxnId,
  onSelectTxn,
  onSimulatePayment,
  isRunning,
  currentProcessingId,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterType>('ALL');

  const filteredTxns = transactions.filter((txn) => {
    const matchesSearch =
      txn.transaction_id.toLowerCase().includes(search.toLowerCase()) ||
      txn.customer_id.toLowerCase().includes(search.toLowerCase()) ||
      txn.raw_gateway_message.toLowerCase().includes(search.toLowerCase());

    if (!matchesSearch) return false;

    const cat = getCategory(txn);
    const audit = auditLogs[txn.transaction_id];

    if (filter === 'ALL') return true;
    if (filter === 'SOFT') return cat === 'SOFT';
    if (filter === 'HARD') return cat === 'HARD';
    if (filter === 'ABANDON') return cat === 'ABANDON';
    if (filter === 'SUB') return cat === 'SUB';
    if (filter === 'RECOVERED') return audit?.outcome === 'RECOVERED';
    if (filter === 'ESCALATED') return audit?.outcome === 'ESCALATED' || audit?.decision.action === 'ESCALATE_TO_EXCEPTION';

    return true;
  });

  const recoveredCount = Object.values(auditLogs).filter((l) => l.outcome === 'RECOVERED').length;

  return (
    <div className="glass-panel rounded-2xl flex flex-col h-full min-h-0 overflow-hidden border border-slate-800/70 shadow-2xl">
      {/* Header */}
      <div className="p-3.5 border-b border-slate-800/80 space-y-2.5 flex-shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="relative">
              <div className={`w-2.5 h-2.5 rounded-full ${isRunning ? 'bg-blue-400' : 'bg-slate-600'}`} />
              {isRunning && (
                <div className="absolute inset-0 w-2.5 h-2.5 rounded-full bg-blue-400 animate-ping" />
              )}
            </div>
            <h2 className="font-semibold text-sm text-slate-100 tracking-tight">Batch Feed</h2>
          </div>
          <div className="flex items-center gap-1.5">
            {recoveredCount > 0 && (
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-400 border border-emerald-500/25">
                {recoveredCount}✓
              </span>
            )}
            <span className="text-[10px] font-mono font-medium px-2 py-0.5 rounded-full bg-slate-800/80 text-slate-400 border border-slate-700/50">
              {filteredTxns.length}/{transactions.length}
            </span>
          </div>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search ID, customer, error..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 bg-slate-950/60 border border-slate-800/80 rounded-xl text-[12px] text-slate-200 placeholder-slate-600 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20 transition-all font-sans"
          />
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5 scrollbar-none">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold whitespace-nowrap transition-all ${
                filter === tab.id
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25'
                  : 'bg-slate-800/50 text-slate-500 hover:text-slate-300 hover:bg-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Transaction List */}
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-2.5 space-y-1.5">
        {filteredTxns.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 text-slate-600 text-xs space-y-2">
            <Filter className="w-6 h-6 opacity-30" />
            <p>No transactions match filter.</p>
          </div>
        ) : (
          filteredTxns.map((txn) => {
            const audit = auditLogs[txn.transaction_id];
            const isSelected = activeTxnId === txn.transaction_id;
            const isProcessing = currentProcessingId === txn.transaction_id;
            const cat = getCategory(txn);
            const catStyle = CATEGORY_STYLE[cat];
            const isRecovered = audit?.outcome === 'RECOVERED';
            const isEscalated = audit?.outcome === 'ESCALATED' || audit?.decision.action === 'ESCALATE_TO_EXCEPTION';

            return (
              <div
                key={txn.transaction_id}
                onClick={() => onSelectTxn(txn)}
                className={`relative rounded-xl border cursor-pointer transition-all duration-200 overflow-hidden card-hover group ${
                  isSelected
                    ? 'bg-blue-950/50 border-blue-500/60 shadow-lg shadow-blue-500/10'
                    : isProcessing
                    ? 'bg-indigo-950/30 border-indigo-500/50 ring-1 ring-indigo-500/30'
                    : 'bg-slate-950/40 border-slate-800/60 hover:border-slate-700/80 hover:bg-slate-900/40'
                }`}
              >
                {/* Processing shimmer bar */}
                {isProcessing && (
                  <div className="absolute top-0 left-0 right-0 h-0.5 shimmer" />
                )}

                {/* Outcome indicator strip */}
                {audit && (
                  <div className={`absolute left-0 top-0 bottom-0 w-0.5 rounded-l-xl ${
                    isRecovered
                      ? 'bg-emerald-500 shadow-sm shadow-emerald-500/50'
                      : isEscalated
                      ? 'bg-red-500'
                      : audit.decision.action === 'SCHEDULED_RETRY_WITH_NUDGE'
                      ? 'bg-amber-400'
                      : 'bg-slate-600'
                  }`} />
                )}

                <div className="p-3 pl-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono text-[11px] font-bold text-slate-200">
                          {txn.transaction_id}
                        </span>
                        {/* Category dot */}
                        <span className={`inline-flex items-center gap-0.5 text-[9px] px-1.5 py-0.5 rounded-md font-semibold ${catStyle.bg} ${catStyle.text} border border-current/20`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${catStyle.dot} inline-block`} />
                          {cat}
                        </span>
                        {txn.retry_count > 0 && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded-md bg-amber-500/10 text-amber-400 border border-amber-500/20 flex items-center gap-0.5">
                            <Repeat className="w-2 h-2" />
                            {txn.retry_count}×
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-slate-500">
                        <span>{txn.customer_id}</span>
                        <span>·</span>
                        <span className="capitalize">{txn.channel}</span>
                        <span>·</span>
                        <span>{txn.customer_language_pref}</span>
                      </div>
                    </div>

                    {/* Right side: amount + status */}
                    <div className="flex flex-col items-end gap-1 flex-shrink-0">
                      <div className="flex items-center gap-0.5 text-[11px] font-mono font-bold text-slate-300">
                        <IndianRupee className="w-3 h-3 text-slate-500" />
                        {txn.amount.toLocaleString('en-IN')}
                      </div>
                      {/* Status badge */}
                      {audit ? (
                        isRecovered ? (
                          <span className="badge-recovered inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] font-bold shadow-sm shadow-emerald-500/15">
                            <CheckCircle2 className="w-2.5 h-2.5 mr-0.5" /> Recovered
                          </span>
                        ) : isEscalated ? (
                          <span className="badge-escalated inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] font-bold">
                            <AlertTriangle className="w-2.5 h-2.5 mr-0.5" /> Escalated
                          </span>
                        ) : audit.decision.action === 'SCHEDULED_RETRY_WITH_NUDGE' ? (
                          <span className="badge-scheduled inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] font-bold">
                            <Clock className="w-2.5 h-2.5 mr-0.5" /> Scheduled
                          </span>
                        ) : (
                          <span className="badge-pending inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] font-medium">
                            <XCircle className="w-2.5 h-2.5 mr-0.5" /> Failed
                          </span>
                        )
                      ) : isProcessing ? (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-blue-500/15 text-blue-300 border border-blue-500/30 animate-pulse">
                          Analyzing…
                        </span>
                      ) : (
                        <span className="badge-pending inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] font-medium">
                          Pending
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Raw Error */}
                  <div className="mt-2 text-[10px] text-slate-500 line-clamp-1 font-mono bg-slate-900/60 px-2 py-1 rounded-lg border border-slate-800/40">
                    {txn.raw_gateway_message}
                  </div>

                  {/* Quick Action Pay button if not recovered and not hard decline */}
                  {!isRecovered && !isEscalated && cat !== 'HARD' && (
                    <div className="mt-2 flex items-center justify-between pt-1 border-t border-slate-800/60 text-[10px]">
                      <span className="text-slate-500 font-mono">Simulate Customer Action</span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectTxn(txn);
                          onSimulatePayment?.(txn.transaction_id, audit?.razorpay_action_ref || undefined);
                        }}
                        className="px-2 py-0.5 rounded bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center gap-1 font-semibold transition-all cursor-pointer"
                        title="Simulate customer paying via Razorpay link and trigger webhook"
                      >
                        <CreditCard className="w-2.5 h-2.5" />
                        <span>Simulate Pay</span>
                      </button>
                    </div>
                  )}

                  {/* Audit result preview if selected + recovered */}
                  {isSelected && isRecovered && (
                    <div className="mt-1.5 flex items-center gap-1 text-[10px] text-emerald-400/80">
                      <ChevronRight className="w-3 h-3" />
                      <span>Click to view full audit trail</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

