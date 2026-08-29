import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Play,
  RotateCcw,
  AlertTriangle,
  Power,
  Download,
  ShieldCheck,
  Building2,
  ArrowRight,
  ExternalLink,
} from 'lucide-react';
import type { Transaction } from '../types';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  transactions: Transaction[];
  onSelectTxn: (txn: Transaction) => void;
  onRunPipeline: () => void;
  onGenerateBatch: () => void;
  onOpenExceptions: () => void;
  onToggleKillSwitch: () => void;
  onOpenCompliance: () => void;
  onOpenB2B: () => void;
  onExportScorecard: () => void;
}

interface PaletteItem {
  id: string;
  group: 'Actions' | 'Navigation' | 'Transactions';
  label: string;
  subtitle?: string;
  icon: React.ReactNode;
  shortcut?: string;
  action: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  transactions,
  onSelectTxn,
  onRunPipeline,
  onGenerateBatch,
  onOpenExceptions,
  onToggleKillSwitch,
  onOpenCompliance,
  onOpenB2B,
  onExportScorecard,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Focus input when opened
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Build items list
  const baseActions: PaletteItem[] = [
    {
      id: 'act-run',
      group: 'Actions',
      label: 'Run autonomous pipeline',
      subtitle: 'Execute diagnosis, guardrails, and nudges on batch',
      icon: <Play className="w-4 h-4 text-[#3B82F6]" />,
      shortcut: '↵',
      action: () => {
        onRunPipeline();
        onClose();
      },
    },
    {
      id: 'act-batch',
      group: 'Actions',
      label: 'Generate fresh synthetic batch',
      subtitle: '70 mixed failure transactions',
      icon: <RotateCcw className="w-4 h-4 text-[#9E9EA7]" />,
      shortcut: 'B',
      action: () => {
        onGenerateBatch();
        onClose();
      },
    },
    {
      id: 'act-exceptions',
      group: 'Actions',
      label: 'Open exception queue',
      subtitle: 'Review human escalation cases',
      icon: <AlertTriangle className="w-4 h-4 text-[#EF4444]" />,
      shortcut: 'E',
      action: () => {
        onOpenExceptions();
        onClose();
      },
    },
    {
      id: 'act-killswitch',
      group: 'Actions',
      label: 'Toggle emergency kill switch',
      subtitle: 'Halt autonomous actions & route to human desk',
      icon: <Power className="w-4 h-4 text-[#F59E0B]" />,
      shortcut: 'K',
      action: () => {
        onToggleKillSwitch();
        onClose();
      },
    },
    {
      id: 'act-export',
      group: 'Actions',
      label: 'Export scorecard & benchmark CSV',
      subtitle: 'Download unit economics report',
      icon: <Download className="w-4 h-4 text-[#9E9EA7]" />,
      shortcut: 'S',
      action: () => {
        onExportScorecard();
        onClose();
      },
    },
  ];

  const baseNav: PaletteItem[] = [
    {
      id: 'nav-compliance',
      group: 'Navigation',
      label: 'Regulatory compliance matrix',
      subtitle: 'DPDP 2023 · TRAI DLT · RBI CoFT',
      icon: <ShieldCheck className="w-4 h-4 text-[#10B981]" />,
      shortcut: 'C',
      action: () => {
        onOpenCompliance();
        onClose();
      },
    },
    {
      id: 'nav-b2b',
      group: 'Navigation',
      label: 'B2B Receivables & overdue ledger',
      subtitle: 'Track 03 enterprise invoice dunning',
      icon: <Building2 className="w-4 h-4 text-[#3B82F6]" />,
      shortcut: 'L',
      action: () => {
        onOpenB2B();
        onClose();
      },
    },
    {
      id: 'nav-github',
      group: 'Navigation',
      label: 'View source on GitHub',
      subtitle: 'Repository documentation & test suite',
      icon: <ExternalLink className="w-4 h-4 text-[#6B6B75]" />,
      action: () => {
        window.open('https://github.com/imagine1phoenix/recovery-copilot', '_blank');
        onClose();
      },
    },
  ];

  const transactionItems: PaletteItem[] = transactions.map((txn) => ({
    id: `txn-${txn.transaction_id}`,
    group: 'Transactions',
    label: txn.transaction_id,
    subtitle: `₹${txn.amount.toLocaleString('en-IN')} · ${txn.raw_gateway_message} (${txn.customer_id})`,
    icon: <ArrowRight className="w-4 h-4 text-[#6B6B75]" />,
    shortcut: 'View',
    action: () => {
      onSelectTxn(txn);
      onClose();
    },
  }));

  const allItems = [...baseActions, ...baseNav, ...transactionItems];

  const filteredItems = allItems.filter((item) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      item.label.toLowerCase().includes(q) ||
      item.subtitle?.toLowerCase().includes(q) ||
      item.group.toLowerCase().includes(q)
    );
  });

  // Keyboard navigation inside palette
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1 < filteredItems.length ? prev + 1 : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev - 1 >= 0 ? prev - 1 : filteredItems.length - 1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (filteredItems[selectedIndex]) {
          filteredItems[selectedIndex].action();
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, filteredItems, selectedIndex, onClose]);

  // Scroll selected item into view
  useEffect(() => {
    if (listRef.current) {
      const selectedEl = listRef.current.querySelector(`[data-index="${selectedIndex}"]`);
      if (selectedEl) {
        selectedEl.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [selectedIndex]);

  if (!isOpen) return null;

  // Group filtered items
  const groupedItems = filteredItems.reduce<Record<string, { item: PaletteItem; globalIndex: number }[]>>(
    (acc, item, globalIndex) => {
      if (!acc[item.group]) acc[item.group] = [];
      acc[item.group].push({ item, globalIndex });
      return acc;
    },
    {}
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[3px] flex justify-center items-start pt-[12vh] p-4 select-none animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[560px] bg-[#111113] border border-[rgba(255,255,255,0.09)] rounded-[12px] shadow-2xl overflow-hidden flex flex-col animate-scale-in">
        {/* Input Bar at top (48px) */}
        <div className="h-[48px] px-4 border-b border-[rgba(255,255,255,0.06)] flex items-center gap-3 flex-shrink-0 bg-[#111113]">
          <Search className="w-4 h-4 text-[#6B6B75] flex-shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Search transactions, commands…"
            className="flex-1 bg-transparent border-0 outline-none text-[14px] text-[#EDEDEE] placeholder-[#6B6B75] h-full"
          />
        </div>

        {/* Results List (max 400px scrollable) */}
        <div
          ref={listRef}
          className="max-h-[380px] overflow-y-auto custom-scrollbar p-2 space-y-3"
        >
          {filteredItems.length === 0 ? (
            <div className="py-8 text-center text-[#6B6B75] text-[13px]">
              No matching commands or transactions
            </div>
          ) : (
            Object.entries(groupedItems).map(([groupName, groupItems]) => (
              <div key={groupName} className="space-y-1">
                <div className="px-3 py-1 text-[11px] font-medium uppercase tracking-[0.06em] text-[#6B6B75]">
                  {groupName}
                </div>
                {groupItems.map(({ item, globalIndex }) => {
                  const isSelected = selectedIndex === globalIndex;
                  return (
                    <div
                      key={item.id}
                      data-index={globalIndex}
                      onClick={item.action}
                      onMouseEnter={() => setSelectedIndex(globalIndex)}
                      className={`h-[40px] px-3 rounded-[6px] flex items-center justify-between cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#17171A] text-[#EDEDEE] border-l-2 border-l-[#3B82F6]'
                          : 'text-[#9E9EA7] hover:bg-[#17171A] hover:text-[#EDEDEE]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span className="flex-shrink-0">{item.icon}</span>
                        <span className="text-[13px] font-normal truncate">{item.label}</span>
                        {item.subtitle && (
                          <span className="text-[11px] text-[#6B6B75] truncate hidden sm:inline">
                            · {item.subtitle}
                          </span>
                        )}
                      </div>

                      {item.shortcut && (
                        <kbd className="text-[11px] font-mono text-[#6B6B75] px-1.5 py-0.5 rounded bg-[#111113] border border-[rgba(255,255,255,0.06)] ml-2 flex-shrink-0">
                          {item.shortcut}
                        </kbd>
                      )}
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>

        {/* Footer (8px vertical padding, 11px hint text) */}
        <div className="h-[36px] px-4 py-2 border-t border-[rgba(255,255,255,0.06)] bg-[#0E0E10] flex items-center justify-between text-[11px] text-[#6B6B75] flex-shrink-0">
          <span>Linear-style command center</span>
          <span>↑↓ navigate · ↵ select · esc close</span>
        </div>
      </div>
    </div>
  );
};

export default CommandPalette;
