import React, { useState, useEffect } from 'react';
import {
  X,
  Building2,
  FileText,
  Copy,
  Check,
} from 'lucide-react';
import { fetchB2BInvoices, generateB2BDunning } from '../api';
import type { B2BInvoice } from '../types';

interface B2BReceivablesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const B2BReceivablesModal: React.FC<B2BReceivablesModalProps> = ({ isOpen, onClose }) => {
  const [invoices, setInvoices] = useState<B2BInvoice[]>([]);
  const [selectedInvoice, setSelectedInvoice] = useState<B2BInvoice | null>(null);
  const [dunningNotice, setDunningNotice] = useState<any>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleGenerateNotice = React.useCallback(async (invoice: B2BInvoice) => {
    try {
      setIsGenerating(true);
      const res = await generateB2BDunning(invoice.invoice_id);
      setDunningNotice(res.dunning_notice);
      setIsGenerating(false);
    } catch (err) {
      setIsGenerating(false);
      console.error(err);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      fetchB2BInvoices()
        .then((data) => {
          setInvoices(data);
          if (data.length > 0) {
            setSelectedInvoice(data[0]);
            handleGenerateNotice(data[0]);
          }
        })
        .catch(console.error);
    }
  }, [isOpen, handleGenerateNotice]);

  if (!isOpen) return null;

  const totalOutstanding = invoices.reduce((acc, inv) => acc + inv.amount, 0);

  const handleCopyNotice = () => {
    if (dunningNotice?.email_body) {
      navigator.clipboard.writeText(dunningNotice.email_body);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[4px] flex items-center justify-center p-4 select-none">
      <div className="bg-[#111113] border border-[rgba(255,255,255,0.09)] w-full max-w-4xl rounded-[12px] shadow-2xl overflow-hidden flex flex-col max-h-[85vh] animate-fade-in">
        {/* Header */}
        <div className="h-[56px] px-6 border-b border-[rgba(255,255,255,0.06)] flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <Building2 className="w-4 h-4 text-[#3B82F6]" />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[15px] font-medium text-[#EDEDEE]">
                  B2B Receivables & Invoices
                </span>
                <span className="text-[11px] font-mono text-[#6B6B75]">
                  Track 03
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <span className="text-[11px] text-[#6B6B75] uppercase tracking-[0.06em] mr-2">Total Outstanding</span>
              <span className="text-[13px] font-medium font-mono text-[#F59E0B] tabular-nums">
                ₹{totalOutstanding.toLocaleString('en-IN')}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded flex items-center justify-center text-[#6B6B75] hover:text-[#EDEDEE] hover:bg-[#1D1D21] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body Grid */}
        <div className="grid grid-cols-12 flex-1 min-h-0 divide-x divide-[rgba(255,255,255,0.06)] overflow-hidden">
          {/* Column 1: Overdue Invoices Ledger (5 cols) */}
          <div className="col-span-5 flex flex-col min-h-0 overflow-y-auto p-4 space-y-2 custom-scrollbar bg-[#111113]">
            <div className="flex items-center justify-between text-[11px] text-[#6B6B75] uppercase tracking-[0.06em] font-medium px-1 pb-1">
              <span>Overdue Invoices</span>
              <span className="font-mono">{invoices.length} Accounts</span>
            </div>

            {invoices.map((inv) => (
              <div
                key={inv.invoice_id}
                onClick={() => {
                  setSelectedInvoice(inv);
                  handleGenerateNotice(inv);
                }}
                className={`p-3 rounded-[6px] border transition-colors cursor-pointer space-y-1.5 ${
                  selectedInvoice?.invoice_id === inv.invoice_id
                    ? 'bg-[#1D1D21] border-[#3B82F6] border-l-2'
                    : 'bg-[#17171A] hover:bg-[#1D1D21] border-[rgba(255,255,255,0.06)]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-mono font-medium text-[#EDEDEE]">{inv.invoice_id}</span>
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                      inv.days_overdue > 30
                        ? 'text-[#EF4444] bg-[#EF4444]/10'
                        : 'text-[#F59E0B] bg-[#F59E0B]/10'
                    }`}
                  >
                    {inv.days_overdue}d Overdue
                  </span>
                </div>

                <div className="text-[12px] text-[#9E9EA7] font-medium truncate">
                  {inv.company_name}
                </div>

                <div className="flex items-center justify-between text-[11px] text-[#6B6B75]">
                  <span>GST: {inv.gstin}</span>
                  <span className="font-mono font-medium text-[#EDEDEE] tabular-nums">
                    ₹{inv.amount.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Column 2: Invoice Detail & Dunning Preview (7 cols) */}
          <div className="col-span-7 flex flex-col min-h-0 overflow-y-auto p-5 space-y-4 custom-scrollbar bg-[#111113]">
            {selectedInvoice ? (
              <>
                {/* Account Summary */}
                <div className="p-4 rounded-[6px] bg-[#17171A] border border-[rgba(255,255,255,0.06)] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[14px] font-medium text-[#EDEDEE]">
                        {selectedInvoice.company_name}
                      </div>
                      <div className="text-[11px] text-[#6B6B75] mt-0.5">
                        Contact: {selectedInvoice.contact_person} ({selectedInvoice.contact_email}) · Terms: {selectedInvoice.payment_terms}
                      </div>
                    </div>
                    <span className="text-[16px] font-semibold font-mono text-[#EDEDEE] tabular-nums">
                      ₹{selectedInvoice.amount.toLocaleString('en-IN')}
                    </span>
                  </div>

                  {(() => {
                    const tdsDeductible = Math.round(selectedInvoice.base_amount * (selectedInvoice.tds_rate_pct / 100));
                    const netPayable = selectedInvoice.amount - tdsDeductible;
                    return (
                      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[rgba(255,255,255,0.06)] text-[11px] text-[#6B6B75]">
                        <div>
                          <span>TDS Deductible: </span>
                          <span className="font-mono text-[#9E9EA7]">₹{tdsDeductible.toLocaleString('en-IN')}</span>
                        </div>
                        <div>
                          <span>Net Payable: </span>
                          <span className="font-mono text-[#10B981]">₹{netPayable.toLocaleString('en-IN')}</span>
                        </div>
                        <div>
                          <span>Ageing Bucket: </span>
                          <span className="font-mono text-[#F59E0B]">{selectedInvoice.ageing_bucket}</span>
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* Dunning Notice Preview */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] uppercase tracking-[0.06em] text-[#6B6B75] font-medium">
                      Automated Dunning Notice
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyNotice}
                      className="text-[12px] text-[#9E9EA7] hover:text-[#EDEDEE] transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-[#10B981]" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied ? 'Copied' : 'Copy Notice'}</span>
                    </button>
                  </div>

                  {isGenerating ? (
                    <div className="p-4 rounded-[6px] bg-[#17171A] space-y-2">
                      <div className="skeleton h-4 w-3/4 rounded-[4px]" />
                      <div className="skeleton h-3 w-full rounded-[4px]" />
                      <div className="skeleton h-3 w-5/6 rounded-[4px]" />
                    </div>
                  ) : dunningNotice ? (
                    <div className="p-4 rounded-[6px] bg-[#17171A] border border-[rgba(255,255,255,0.06)] font-mono text-[12px] text-[#9E9EA7] whitespace-pre-wrap leading-relaxed">
                      {dunningNotice.email_body}
                    </div>
                  ) : null}
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center h-48 text-[#6B6B75] text-[12px]">
                <FileText className="w-6 h-6 mb-2 opacity-40" />
                <span>Select an invoice from the ledger to view details</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default B2BReceivablesModal;
