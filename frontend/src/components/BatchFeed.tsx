import React, { useState, useRef, useEffect } from 'react';
import {
  Search,
  MoreVertical,
  Database,
  Zap,
  Inbox,
} from 'lucide-react';
import type { Transaction, AuditLog } from '../types';

interface BatchFeedProps {
  transactions: Transaction[];
  auditLogs: Record<string, AuditLog>;
  activeTxnId: string | null;
  onSelectTxn: (txn: Transaction) => void;
  onSimulatePayment?: (txnId: string, paymentLinkId?: string) => void;
  onLoadAnonymizedSample?: () => void;
  onInjectChaos?: () => void;
  isRunning?: boolean;
  currentProcessingId: string | null;
}

type FilterType = 'ALL' | 'SOFT' | 'HARD' | 'ABANDON' | 'SUB' | 'RECOVERED';

const getCategory = (txn: Transaction): 'SOFT' | 'HARD' | 'ABANDON' | 'SUB' => {
  if (txn.status === 'abandoned') return 'ABANDON';
  if (txn.channel === 'subscription') return 'SUB';
  const msg = txn.raw_gateway_message.toUpperCase();
  if (
    msg.includes('STOLEN') ||
    msg.includes('FRAUD') ||
    msg.includes('RISK') ||
    msg.includes('INVALID') ||
    msg.includes('EXPIRED') ||
    msg.includes('CVV') ||
    msg.includes('LUHN') ||
    msg.includes('INACTIVE')
  ) {
    return 'HARD';
  }
  return 'SOFT';
};

const getStatusDotColor = (txn: Transaction, audit?: AuditLog) => {
  if (audit?.outcome === 'RECOVERED') return 'bg-[#10B981]';
  const cat = getCategory(txn);
  if (cat === 'SOFT') return 'bg-[#F59E0B]';
  if (cat === 'HARD') return 'bg-[#EF4444]';
  if (cat === 'ABANDON') return 'bg-[#64748B]';
  if (cat === 'SUB') return 'bg-[#3B82F6]';
  return 'bg-[#64748B]';
};

export const BatchFeed: React.FC<BatchFeedProps> = ({
  transactions,
  auditLogs,
  activeTxnId,
  onSelectTxn,
  onLoadAnonymizedSample,
  onInjectChaos,
  isRunning: _isRunning,
  currentProcessingId,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterType>('ALL');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const totalCount = transactions.length;
  const softCount = transactions.filter((t) => getCategory(t) === 'SOFT').length;
  const hardCount = transactions.filter((t) => getCategory(t) === 'HARD').length;
  const cartCount = transactions.filter((t) => getCategory(t) === 'ABANDON').length;
  const subCount = transactions.filter((t) => getCategory(t) === 'SUB').length;
  const recoveredCount = Object.values(auditLogs).filter((l) => l.outcome === 'RECOVERED').length;

  const CHIPS: { id: FilterType; label: string; count: number }[] = [
    { id: 'ALL', label: 'All', count: totalCount },
    { id: 'SOFT', label: 'Soft', count: softCount },
    { id: 'HARD', label: 'Hard', count: hardCount },
    { id: 'ABANDON', label: 'Cart', count: cartCount },
    { id: 'SUB', label: 'Sub', count: subCount },
    { id: 'RECOVERED', label: 'Recovered', count: recoveredCount },
  ];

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

    return true;
  });

  return (
    <div className="flex flex-col h-full min-h-0 bg-[#111113] text-[#EDEDEE] select-none">
      {/* COLUMN HEADER (sticky at top, 48px height) */}
      <div className="h-[48px] px-4 border-b border-[rgba(255,255,255,0.06)] flex items-center justify-between flex-shrink-0 relative">
        <span className="text-[13px] font-medium text-[#EDEDEE]">
          Transactions
        </span>
        <div className="flex items-center gap-2">
          <span className="text-[12px] text-[#6B6B75] tabular-nums font-mono">
            {totalCount}
          </span>
          {/* Three-dot Overflow Menu Button */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              id="batch-menu-btn"
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="w-6 h-6 rounded flex items-center justify-center text-[#6B6B75] hover:text-[#EDEDEE] hover:bg-[#1D1D21] transition-colors cursor-pointer"
              title="Batch actions"
            >
              <MoreVertical className="w-3.5 h-3.5" />
            </button>

            {/* Dropdown Menu */}
            {isMenuOpen && (
              <div className="absolute right-0 top-7 z-30 w-44 bg-[#17171A] border border-[rgba(255,255,255,0.09)] rounded-[6px] p-1 shadow-lg animate-fade-in">
                <button
                  type="button"
                  onClick={() => {
                    setIsMenuOpen(false);
                    onLoadAnonymizedSample?.();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 text-[12px] text-[#EDEDEE] hover:bg-[#1D1D21] rounded-[4px] transition-colors text-left cursor-pointer"
                >
                  <Database className="w-3.5 h-3.5 text-[#64748B]" />
                  <span>Prod Sample</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsMenuOpen(false);
                    onInjectChaos?.();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 text-[12px] text-[#EDEDEE] hover:bg-[#1D1D21] rounded-[4px] transition-colors text-left cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5 text-[#F59E0B]" />
                  <span>Inject Chaos</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* FILTER BAR (below header) */}
      <div className="px-4 py-3 flex-shrink-0 border-b border-[rgba(255,255,255,0.06)]">
        {/* Search Input */}
        <div className="relative w-full">
          <Search className="w-3.5 h-3.5 text-[#6B6B75] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search ID, customer…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-8 pl-8 pr-3 bg-[#17171A] text-[#EDEDEE] text-[12px] placeholder-[#6B6B75] rounded-[6px] border-0 outline-none focus:ring-1 focus:ring-[#3B82F6] transition-all font-sans"
          />
        </div>

        {/* Filter Chips Row (Horizontal Scroll, No Scrollbar) */}
        <div className="mt-3 flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden pb-0.5">
          {CHIPS.map((chip) => {
            const isActive = filter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setFilter(chip.id)}
                className={`h-6 px-2.5 rounded-[4px] text-[11px] font-medium flex items-center whitespace-nowrap transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#1D1D21] text-[#EDEDEE]'
                    : 'bg-transparent text-[#9E9EA7] hover:bg-[#17171A] hover:text-[#EDEDEE]'
                }`}
              >
                <span>{chip.label}</span>
                <span className="text-[#6B6B75] ml-1 tabular-nums font-mono">
                  {chip.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TRANSACTION LIST */}
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
        {transactions.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full p-8 text-center">
            <Inbox className="w-6 h-6 text-[#6B6B75]" />
            <p className="mt-3 text-[13px] font-medium text-[#9E9EA7]">
              Load a batch to begin
            </p>
            <button
              type="button"
              onClick={onLoadAnonymizedSample}
              className="mt-3 h-8 px-3 rounded-[6px] text-[12px] font-medium text-white bg-[#3B82F6] hover:bg-[#2563EB] transition-colors cursor-pointer"
            >
              Generate sample batch
            </button>
          </div>
        ) : filteredTxns.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full p-8 text-center">
            <Search className="w-6 h-6 text-[#6B6B75]" />
            <p className="mt-3 text-[13px] font-medium text-[#9E9EA7]">
              No transactions match your search
            </p>
            <p className="mt-1 text-[12px] text-[#6B6B75]">
              Try adjusting your search terms or filter
            </p>
          </div>
        ) : (
          filteredTxns.map((txn) => {
            const audit = auditLogs[txn.transaction_id];
            const isSelected = activeTxnId === txn.transaction_id;
            const isProcessing = currentProcessingId === txn.transaction_id;
            const dotColor = getStatusDotColor(txn, audit);
            const channelFormatted = txn.channel.toLowerCase();
            const langFormatted = (txn.customer_language_pref || 'en').toUpperCase();

            return (
              <div
                key={txn.transaction_id}
                onClick={() => onSelectTxn(txn)}
                className={`h-[72px] px-4 py-3 border-b border-[rgba(255,255,255,0.06)] flex flex-col justify-between cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-[#1D1D21] border-l-2 border-l-[#3B82F6]'
                    : isProcessing
                    ? 'bg-[#17171A] border-l-2 border-l-[#3B82F6]/50'
                    : 'hover:bg-[#17171A] border-l-2 border-l-transparent'
                }`}
              >
                {/* LINE 1 (top): ID, Status Dot, Amount */}
                <div className="flex items-center justify-between leading-none">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-[12px] text-[#EDEDEE] truncate">
                      {txn.transaction_id}
                    </span>
                    {/* Status dot only (6px circle) */}
                    <span
                      className={`w-1.5 h-1.5 rounded-full inline-block flex-shrink-0 ${dotColor} ${
                        isProcessing ? 'animate-pulse' : ''
                      }`}
                      title={audit?.outcome || getCategory(txn)}
                    />
                  </div>

                  <span className="text-[13px] font-medium text-[#EDEDEE] tabular-nums font-sans">
                    ₹{txn.amount.toLocaleString('en-IN')}
                  </span>
                </div>

                {/* LINE 2 (bottom, 4px top margin): Customer Info & Attempt Count */}
                <div className="mt-1 flex items-center justify-between leading-none text-[11px]">
                  <span className="text-[#6B6B75] truncate mr-2">
                    {txn.customer_id.toLowerCase()} · {channelFormatted} · {langFormatted}
                  </span>

                  <span
                    className={`font-mono tabular-nums flex-shrink-0 ${
                      txn.retry_count > 0 ? 'text-[#F59E0B]' : 'text-[#6B6B75]'
                    }`}
                  >
                    {txn.retry_count}/3
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default BatchFeed;
