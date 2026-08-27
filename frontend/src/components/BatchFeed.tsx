import React, { useState } from 'react';
import { Search, Filter, AlertTriangle, CheckCircle2, XCircle, Clock, Repeat } from 'lucide-react';
import type { Transaction, AuditLog } from '../types';

interface BatchFeedProps {
  transactions: Transaction[];
  auditLogs: Record<string, AuditLog>;
  activeTxnId: string | null;
  onSelectTxn: (txn: Transaction) => void;
  isRunning?: boolean;
  currentProcessingId: string | null;
}

type FilterType = 'ALL' | 'SOFT' | 'HARD' | 'ABANDON' | 'SUB' | 'RECOVERED' | 'ESCALATED';

export const BatchFeed: React.FC<BatchFeedProps> = ({
  transactions,
  auditLogs,
  activeTxnId,
  onSelectTxn,
  isRunning,
  currentProcessingId,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterType>('ALL');

  // Classification helper for filter tabs
  const getCategory = (txn: Transaction): string => {
    if (txn.status === 'abandoned') return 'ABANDON';
    if (txn.channel === 'subscription') return 'SUB';
    const msg = txn.raw_gateway_message.toUpperCase();
    if (
      msg.includes('STOLEN') || msg.includes('FRAUD') || msg.includes('RISK') ||
      msg.includes('INVALID') || msg.includes('EXPIRED') || msg.includes('CVV') ||
      msg.includes('LUHN') || msg.includes('INACTIVE')
    ) {
      return 'HARD';
    }
    return 'SOFT';
  };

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

  return (
    <div className="glass-panel rounded-2xl flex flex-col h-full overflow-hidden border border-slate-800/80 bg-slate-900/60 backdrop-blur-xl shadow-2xl">
      {/* Header */}
      <div className="p-4 border-b border-slate-800/80 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className={`w-2.5 h-2.5 rounded-full ${isRunning ? 'bg-blue-400 animate-ping' : 'bg-blue-500'}`}></div>
            <h2 className="font-semibold text-sm text-slate-100 tracking-tight">Batch Feed</h2>
          </div>
          <span className="text-[11px] font-mono font-medium px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700/60">
            {filteredTxns.length} / {transactions.length} Txns
          </span>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search txn ID, customer, error..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 bg-slate-950/70 border border-slate-800 rounded-xl text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30 transition-all font-sans"
          />
        </div>

        {/* Quick Filter Pills */}
        <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 text-[11px] scrollbar-none">
          {(
            [
              { id: 'ALL', label: 'All' },
              { id: 'SOFT', label: 'Soft' },
              { id: 'HARD', label: 'Hard' },
              { id: 'ABANDON', label: 'Cart' },
              { id: 'SUB', label: 'Sub' },
              { id: 'RECOVERED', label: 'Recovered' },
              { id: 'ESCALATED', label: 'Escalated' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition-all ${
                filter === tab.id
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                  : 'bg-slate-800/60 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Transaction List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {filteredTxns.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 text-slate-500 text-xs space-y-2">
            <Filter className="w-6 h-6 opacity-40" />
            <p>No transactions match filter.</p>
          </div>
        ) : (
          filteredTxns.map((txn) => {
            const audit = auditLogs[txn.transaction_id];
            const isSelected = activeTxnId === txn.transaction_id;
            const isProcessing = currentProcessingId === txn.transaction_id;

            return (
              <div
                key={txn.transaction_id}
                onClick={() => onSelectTxn(txn)}
                className={`p-3 rounded-xl border cursor-pointer transition-all duration-200 relative group ${
                  isSelected
                    ? 'bg-blue-950/40 border-blue-500/70 shadow-lg shadow-blue-500/10'
                    : isProcessing
                    ? 'bg-indigo-950/30 border-indigo-500/60 ring-1 ring-indigo-500/40'
                    : 'bg-slate-950/40 border-slate-800/80 hover:border-slate-700 hover:bg-slate-800/30'
                }`}
              >
                {/* Processing Indicator bar */}
                {isProcessing && (
                  <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-blue-500 via-indigo-400 to-blue-500 animate-pulse rounded-t-xl"></div>
                )}

                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="font-mono text-xs font-semibold text-slate-200">
                        {txn.transaction_id}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">
                        {txn.customer_id}
                      </span>
                      {txn.retry_count > 0 && (
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20 flex items-center space-x-0.5">
                          <Repeat className="w-2.5 h-2.5 mr-0.5 inline" />
                          {txn.retry_count}x
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      ₹{txn.amount.toLocaleString('en-IN')} • {txn.channel} • {txn.customer_language_pref}
                    </div>
                  </div>

                  {/* Outcome Status Pill */}
                  <div className="text-right">
                    {audit ? (
                      audit.outcome === 'RECOVERED' ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                          <CheckCircle2 className="w-3 h-3 mr-1" /> Recovered
                        </span>
                      ) : audit.outcome === 'ESCALATED' || audit.decision.action === 'ESCALATE_TO_EXCEPTION' ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-500/15 text-red-400 border border-red-500/30">
                          <AlertTriangle className="w-3 h-3 mr-1" /> Escalated
                        </span>
                      ) : audit.decision.action === 'SCHEDULED_RETRY_WITH_NUDGE' ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                          <Clock className="w-3 h-3 mr-1" /> Scheduled
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-800 text-slate-400 border border-slate-700">
                          <XCircle className="w-3 h-3 mr-1" /> Failed
                        </span>
                      )
                    ) : isProcessing ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-500/20 text-blue-300 border border-blue-500/40 animate-pulse">
                        Analyzing...
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-800/60 text-slate-500 border border-slate-800">
                        Pending
                      </span>
                    )}
                  </div>
                </div>

                {/* Raw Error Preview */}
                <div className="mt-2 text-[11px] text-slate-400 line-clamp-1 bg-slate-900/80 px-2 py-1 rounded-lg font-mono border border-slate-800/50">
                  {txn.raw_gateway_message}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
