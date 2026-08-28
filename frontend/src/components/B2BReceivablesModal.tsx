import React, { useState, useEffect } from 'react';
import {
  X,
  Building2,
  ExternalLink,
  ShieldCheck,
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
  }, [isOpen]);

  const handleGenerateNotice = async (invoice: B2BInvoice) => {
    try {
      setIsGenerating(true);
      const res = await generateB2BDunning(invoice.invoice_id);
      setDunningNotice(res.dunning_notice);
      setIsGenerating(false);
    } catch (err) {
      setIsGenerating(false);
      console.error(err);
    }
  };

  if (!isOpen) return null;

  const totalOutstanding = invoices.reduce((acc, inv) => acc + inv.amount, 0);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 w-full max-w-5xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-fade-in">
        {/* Header */}
        <div className="p-5 border-b border-slate-800/80 bg-slate-950/60 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/10 border border-blue-500/30 flex items-center justify-center text-blue-400">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-base font-bold text-slate-100">B2B Receivables & Invoice Chaser</h2>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
                  Track 03 Direction 2
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Corporate Dunning · GST/TDS Reconciliation (Section 194C/J) · Razorpay Smart Collect
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            <div className="text-right font-mono">
              <div className="text-[10px] text-slate-400 uppercase">Total Outstanding</div>
              <div className="text-sm font-bold text-amber-400">₹{totalOutstanding.toLocaleString('en-IN')}</div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 transition-all border border-slate-700"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body Grid */}
        <div className="grid grid-cols-12 flex-1 min-h-0 divide-x divide-slate-800/80 overflow-hidden">
          {/* Column 1: Overdue Invoices Ledger (5 cols) */}
          <div className="col-span-5 flex flex-col min-h-0 overflow-y-auto p-4 space-y-3 custom-scrollbar bg-slate-950/40">
            <div className="flex items-center justify-between text-xs text-slate-400 font-semibold px-1">
              <span>Overdue Corporate Invoices</span>
              <span className="font-mono">{invoices.length} Accounts</span>
            </div>

            {invoices.map((inv) => (
              <div
                key={inv.invoice_id}
                onClick={() => {
                  setSelectedInvoice(inv);
                  handleGenerateNotice(inv);
                }}
                className={`p-3.5 rounded-xl border transition-all cursor-pointer space-y-2 ${
                  selectedInvoice?.invoice_id === inv.invoice_id
                    ? 'bg-blue-950/40 border-blue-500/50 shadow-md ring-1 ring-blue-500/30'
                    : 'bg-slate-900/60 hover:bg-slate-800/60 border-slate-800/80'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-blue-400">{inv.invoice_id}</span>
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded font-semibold ${
                      inv.days_overdue > 30
                        ? 'bg-red-500/15 text-red-400 border border-red-500/30'
                        : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                    }`}
                  >
                    {inv.days_overdue}d Overdue
                  </span>
                </div>

                <div className="text-xs font-bold text-slate-200 truncate">{inv.company_name}</div>

                <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 pt-1 border-t border-slate-800/60">
                  <span>Terms: {inv.payment_terms}</span>
                  <span className="text-slate-100 font-bold">₹{inv.amount.toLocaleString('en-IN')}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Column 2: Selected Invoice Details & Corporate Dunning (7 cols) */}
          <div className="col-span-7 flex flex-col min-h-0 overflow-y-auto p-5 space-y-4 custom-scrollbar bg-slate-900/40">
            {selectedInvoice && (
              <div className="space-y-4 animate-fade-in">
                {/* Account Details Card */}
                <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-slate-100">{selectedInvoice.company_name}</h3>
                      <p className="text-xs text-slate-400 font-mono">
                        GSTIN: {selectedInvoice.gstin} • Contact: {selectedInvoice.contact_person}
                      </p>
                    </div>
                    <span className="text-xs font-mono text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/20 font-bold">
                      {selectedInvoice.ageing_bucket}
                    </span>
                  </div>

                  {/* GST & TDS Computation Matrix */}
                  <div className="grid grid-cols-4 gap-2 text-center text-xs font-mono pt-2 border-t border-slate-800">
                    <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                      <div className="text-[9px] text-slate-400">Base Amount</div>
                      <div className="text-slate-200 font-bold">₹{selectedInvoice.base_amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</div>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                      <div className="text-[9px] text-slate-400">18% GST</div>
                      <div className="text-blue-400 font-bold">₹{selectedInvoice.gst_amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</div>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                      <div className="text-[9px] text-slate-400">{selectedInvoice.tds_rate_pct}% TDS</div>
                      <div className="text-amber-400 font-bold">
                        {dunningNotice ? dunningNotice.tds_amount : 'Calculating...'}
                      </div>
                    </div>
                    <div className="p-2 rounded-lg bg-emerald-950/30 border border-emerald-500/30">
                      <div className="text-[9px] text-emerald-400">Net Payable</div>
                      <div className="text-emerald-300 font-extrabold">
                        {dunningNotice ? dunningNotice.net_payable : '₹' + selectedInvoice.amount.toLocaleString('en-IN')}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Generated Corporate Dunning Notice */}
                {dunningNotice && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <FileText className={`w-4 h-4 text-blue-400 ${isGenerating ? 'animate-spin' : ''}`} />
                        <span className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                          {isGenerating ? 'Generating Notice...' : 'Automated Dunning Notice'}
                        </span>
                      </div>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(dunningNotice.email_body);
                          setCopied(true);
                          setTimeout(() => setCopied(false), 2000);
                        }}
                        className="text-[11px] text-slate-400 hover:text-slate-200 flex items-center gap-1 font-semibold cursor-pointer"
                      >
                        {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copied ? 'Copied' : 'Copy Notice'}</span>
                      </button>
                    </div>

                    {/* Email Notice Body */}
                    <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 text-xs font-mono space-y-2 text-slate-300 leading-relaxed whitespace-pre-wrap">
                      <div className="text-blue-400 font-bold pb-1 border-b border-slate-800">
                        Subject: {dunningNotice.subject}
                      </div>
                      <p>{dunningNotice.email_body}</p>
                    </div>

                    {/* WhatsApp Quick Nudge */}
                    <div className="p-3 rounded-xl bg-[#064E3B]/30 border border-emerald-500/30 space-y-1.5">
                      <div className="text-[10px] text-emerald-400 font-mono font-bold uppercase tracking-wider flex items-center justify-between">
                        <span>Corporate WhatsApp Nudge</span>
                        <a
                          href={`https://wa.me/${selectedInvoice.contact_phone.replace(/[^\d]/g, '')}?text=${encodeURIComponent(dunningNotice.whatsapp_nudge)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#25D366] hover:underline inline-flex items-center gap-1"
                        >
                          <span>Open in WhatsApp</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                      <p className="text-xs text-emerald-100 font-sans">{dunningNotice.whatsapp_nudge}</p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-3.5 bg-slate-950 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
          <span className="flex items-center gap-1.5 font-mono text-[11px]">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            GSTIN & TDS compliance calibrated under Indian Income Tax Act 1961
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
          >
            Close Drawer
          </button>
        </div>
      </div>
    </div>
  );
};
