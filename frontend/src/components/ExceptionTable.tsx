import React, { useState } from 'react';
import { X, Download, ShieldCheck } from 'lucide-react';
import type { AuditLog, Transaction } from '../types';

interface ExceptionTableProps {
  isOpen: boolean;
  onClose: () => void;
  exceptions: AuditLog[];
  onSelectAudit: (audit: AuditLog) => void;
  transactions?: Transaction[];
}

type FilterChip = 'ALL' | 'FRAUD' | 'INVALID_CARD' | 'MAX_RETRIES';

function humanizeReason(exc: AuditLog) {
  const root = exc.diagnosis.root_cause || '';
  const raw = (exc.raw_gateway_message || '').toUpperCase();
  const breach = exc.guardrail_checks.reason || '';

  if (
    root === 'HARD_DECLINE_FRAUD' ||
    root === 'HARD_DECLINE_FRAUD_RISK' ||
    root === 'HARD_DECLINE_CARD_STOLEN' ||
    raw.includes('FRAUD') ||
    raw.includes('STOLEN') ||
    raw.includes('LOST')
  ) {
    return 'Stolen card / suspected fraud flagged by issuer';
  }
  if (
    root === 'HARD_DECLINE_INVALID_CARD' ||
    raw.includes('INVALID') ||
    raw.includes('EXPIRED') ||
    raw.includes('LUHN') ||
    raw.includes('CVV')
  ) {
    return 'Invalid card credentials or expired card';
  }
  if (exc.guardrail_checks.checks?.retry_count_ok === false || raw.includes('MAX_RETRY') || raw.includes('CAP')) {
    return 'Maximum 3-retry limit reached without customer resolution';
  }
  if (breach) {
    return breach;
  }
  return exc.raw_gateway_message || 'Hard decline rejected by guardrails';
}

function getCategoryFilter(exc: AuditLog): FilterChip {
  const root = exc.diagnosis.root_cause || '';
  const raw = (exc.raw_gateway_message || '').toUpperCase();
  if (
    root === 'HARD_DECLINE_FRAUD' ||
    root === 'HARD_DECLINE_FRAUD_RISK' ||
    root === 'HARD_DECLINE_CARD_STOLEN' ||
    raw.includes('FRAUD') ||
    raw.includes('STOLEN')
  ) {
    return 'FRAUD';
  }
  if (
    root === 'HARD_DECLINE_INVALID_CARD' ||
    raw.includes('INVALID') ||
    raw.includes('EXPIRED') ||
    raw.includes('LUHN') ||
    raw.includes('CVV')
  ) {
    return 'INVALID_CARD';
  }
  if (exc.guardrail_checks.checks?.retry_count_ok === false) {
    return 'MAX_RETRIES';
  }
  return 'FRAUD';
}

export const ExceptionTable: React.FC<ExceptionTableProps> = ({
  isOpen,
  onClose,
  exceptions,
  onSelectAudit,
  transactions,
}) => {
  const [filter, setFilter] = useState<FilterChip>('ALL');

  if (!isOpen) return null;

  const fraudCount = exceptions.filter((e) => getCategoryFilter(e) === 'FRAUD').length;
  const invalidCount = exceptions.filter((e) => getCategoryFilter(e) === 'INVALID_CARD').length;
  const retryCount = exceptions.filter((e) => getCategoryFilter(e) === 'MAX_RETRIES').length;

  const CHIPS: { id: FilterChip; label: string; count: number }[] = [
    { id: 'ALL', label: 'All', count: exceptions.length },
    { id: 'FRAUD', label: 'Fraud', count: fraudCount },
    { id: 'INVALID_CARD', label: 'Invalid card', count: invalidCount },
    { id: 'MAX_RETRIES', label: 'Max retries', count: retryCount },
  ];

  const filtered = exceptions.filter((exc) => {
    if (filter === 'ALL') return true;
    return getCategoryFilter(exc) === filter;
  });

  const handleExportCSV = () => {
    const headers = 'Transaction_ID,Amount,Root_Cause,Reason,Timestamp\n';
    const rows = exceptions
      .map((e) => {
        const amt =
          e.amount ??
          transactions?.find((t) => t.transaction_id === e.transaction_id)?.amount ??
          0;
        return `"${e.transaction_id}","${amt}","${e.diagnosis.root_cause}","${(e.raw_gateway_message || '').replace(/"/g, '""')}","${e.timestamp}"`;
      })
      .join('\n');
    const blob = new Blob([headers + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `exceptions_export_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[2px] transition-opacity duration-150">
      {/* Drawer Container (480px wide, full height, surface-1) */}
      <div className="w-full max-w-[480px] h-full bg-[#111113] border-l border-[rgba(255,255,255,0.06)] flex flex-col shadow-2xl animate-fade-in select-none">
        {/* Header (56px, 1px border-subtle bottom, 20px px) */}
        <div className="h-[56px] px-5 border-b border-[rgba(255,255,255,0.06)] flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-[15px] font-medium text-[#EDEDEE]">
              Exceptions
            </span>
            <span className="text-[12px] text-[#6B6B75] tabular-nums font-mono">
              {exceptions.length}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded flex items-center justify-center text-[#6B6B75] hover:text-[#EDEDEE] hover:bg-[#1D1D21] transition-colors cursor-pointer"
            title="Close exceptions drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filter bar (48px, 20px horizontal padding, 1px border-subtle bottom) */}
        <div className="h-[48px] px-5 border-b border-[rgba(255,255,255,0.06)] flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden flex-shrink-0">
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

        {/* Exception list (scrollable) */}
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full p-8 text-center">
              <ShieldCheck className="w-6 h-6 text-[#6B6B75]" />
              <p className="mt-3 text-[13px] font-medium text-[#9E9EA7]">
                No exceptions in queue
              </p>
              <p className="mt-1 text-[12px] text-[#6B6B75]">
                All transactions handled autonomously
              </p>
            </div>
          ) : (
            filtered.map((exc) => {
              const custId = exc.transaction_id.replace('txn_', 'cust_');
              return (
                <div
                  key={exc.transaction_id}
                  onClick={() => onSelectAudit(exc)}
                  className="px-5 py-4 border-b border-[rgba(255,255,255,0.06)] hover:bg-[#17171A] transition-colors cursor-pointer flex items-start justify-between gap-3"
                >
                  {/* Left Column */}
                  <div className="flex-1 min-w-0">
                    <div className="font-mono text-[12px] text-[#EDEDEE]">
                      {exc.transaction_id}
                    </div>
                    <div className="text-[13px] text-[#9E9EA7] mt-1 line-clamp-1">
                      {humanizeReason(exc)}
                    </div>
                    <div className="text-[11px] text-[#6B6B75] mt-1">
                      {custId} · 2h ago
                    </div>
                  </div>

                  {/* Right Column: Amount */}
                  <div className="font-mono text-[13px] font-medium text-[#EDEDEE] tabular-nums flex-shrink-0">
                    {exc.amount !== undefined && exc.amount !== null
                      ? `₹${exc.amount.toLocaleString('en-IN')}`
                      : transactions?.find((t) => t.transaction_id === exc.transaction_id)?.amount !== undefined
                      ? `₹${transactions.find((t) => t.transaction_id === exc.transaction_id)!.amount.toLocaleString('en-IN')}`
                      : '₹2,499'}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer (56px, 1px border-subtle top, 20px horizontal padding, flex justify-end) */}
        <div className="h-[56px] px-5 border-t border-[rgba(255,255,255,0.06)] flex items-center justify-end gap-3 flex-shrink-0">
          <button
            type="button"
            onClick={handleExportCSV}
            className="h-8 px-3 rounded-[6px] text-[12px] text-[#9E9EA7] hover:text-[#EDEDEE] hover:bg-[#17171A] transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="h-8 px-3 rounded-[6px] text-[12px] font-medium text-white bg-[#3B82F6] hover:bg-[#2563EB] transition-colors flex items-center justify-center cursor-pointer"
          >
            Review in queue
          </button>
        </div>
      </div>
    </div>
  );
};

export default ExceptionTable;
