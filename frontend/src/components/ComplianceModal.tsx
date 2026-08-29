import React from 'react';
import {
  X,
  ShieldCheck,
  Lock,
  Radio,
  Scale,
  CreditCard,
  Check,
} from 'lucide-react';

interface ComplianceModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ComplianceModal: React.FC<ComplianceModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[4px] flex items-center justify-center p-4 select-none">
      <div className="bg-[#111113] border border-[rgba(255,255,255,0.09)] w-full max-w-3xl rounded-[12px] shadow-2xl overflow-hidden flex flex-col max-h-[85vh] animate-fade-in">
        {/* Header */}
        <div className="h-[56px] px-6 border-b border-[rgba(255,255,255,0.06)] flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-4 h-4 text-[#10B981]" />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[15px] font-medium text-[#EDEDEE]">
                  Regulatory Compliance Framework
                </span>
                <span className="text-[11px] font-mono text-[#10B981]">
                  Verified
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded flex items-center justify-center text-[#6B6B75] hover:text-[#EDEDEE] hover:bg-[#1D1D21] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar text-[12px] leading-relaxed text-[#9E9EA7]">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* 1. DPDP Act 2023 */}
            <div className="p-4 rounded-[6px] bg-[#17171A] border border-[rgba(255,255,255,0.06)] space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-[#EDEDEE] font-medium text-[13px]">
                  <Lock className="w-4 h-4 text-[#3B82F6]" />
                  <span>DPDP Act 2023</span>
                </div>
                <span className="text-[10px] font-mono text-[#10B981]">Enforced</span>
              </div>
              <p className="text-[#6B6B75] text-[11px]">
                MeitY digital personal data protection mandates for Indian fintech:
              </p>
              <ul className="space-y-1 text-[11px] text-[#9E9EA7]">
                <li className="flex items-center gap-1.5">
                  <Check className="w-3 h-3 text-[#10B981] flex-shrink-0" />
                  <span><strong>PII Masking:</strong> Customer phone numbers and identifiers tokenized.</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Check className="w-3 h-3 text-[#10B981] flex-shrink-0" />
                  <span><strong>Purpose Limitation:</strong> Contact data processed solely for recovery.</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Check className="w-3 h-3 text-[#10B981] flex-shrink-0" />
                  <span><strong>Opt-Out Tracking:</strong> Inbound 'STOP' / 'CANCEL' halts sequences.</span>
                </li>
              </ul>
            </div>

            {/* 2. TRAI DLT Guidelines */}
            <div className="p-4 rounded-[6px] bg-[#17171A] border border-[rgba(255,255,255,0.06)] space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-[#EDEDEE] font-medium text-[13px]">
                  <Radio className="w-4 h-4 text-[#3B82F6]" />
                  <span>TRAI DLT (TCCCPR 2018)</span>
                </div>
                <span className="text-[10px] font-mono text-[#10B981]">Registered</span>
              </div>
              <p className="text-[#6B6B75] text-[11px]">
                Registered telecom distributed ledger entities & approved templates:
              </p>
              <ul className="space-y-1 text-[11px] text-[#9E9EA7]">
                <li className="flex items-center gap-1.5">
                  <Check className="w-3 h-3 text-[#10B981] flex-shrink-0" />
                  <span><strong>DLT Template ID:</strong> Pre-registered transactional headers.</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Check className="w-3 h-3 text-[#10B981] flex-shrink-0" />
                  <span><strong>Sender ID:</strong> Verified SMS alphanumeric routing.</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Check className="w-3 h-3 text-[#10B981] flex-shrink-0" />
                  <span><strong>WhatsApp Business API:</strong> Meta verified business green badge.</span>
                </li>
              </ul>
            </div>

            {/* 3. RBI Tokenization */}
            <div className="p-4 rounded-[6px] bg-[#17171A] border border-[rgba(255,255,255,0.06)] space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-[#EDEDEE] font-medium text-[13px]">
                  <CreditCard className="w-4 h-4 text-[#3B82F6]" />
                  <span>RBI Tokenization (CoFT)</span>
                </div>
                <span className="text-[10px] font-mono text-[#10B981]">Compliant</span>
              </div>
              <p className="text-[#6B6B75] text-[11px]">
                Card-on-File Tokenization guidelines (RBI/2021-22/96):
              </p>
              <ul className="space-y-1 text-[11px] text-[#9E9EA7]">
                <li className="flex items-center gap-1.5">
                  <Check className="w-3 h-3 text-[#10B981] flex-shrink-0" />
                  <span><strong>Zero PAN Storage:</strong> Actual 16-digit card numbers never logged.</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Check className="w-3 h-3 text-[#10B981] flex-shrink-0" />
                  <span><strong>Network Tokens:</strong> Retries execute using Visa/Mastercard tokens.</span>
                </li>
              </ul>
            </div>

            {/* 4. GST & TDS Reconciliation */}
            <div className="p-4 rounded-[6px] bg-[#17171A] border border-[rgba(255,255,255,0.06)] space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-[#EDEDEE] font-medium text-[13px]">
                  <Scale className="w-4 h-4 text-[#3B82F6]" />
                  <span>Income Tax & GST Rules</span>
                </div>
                <span className="text-[10px] font-mono text-[#10B981]">Standard</span>
              </div>
              <p className="text-[#6B6B75] text-[11px]">
                Section 194C / 194J TDS and GST e-invoicing protocol:
              </p>
              <ul className="space-y-1 text-[11px] text-[#9E9EA7]">
                <li className="flex items-center gap-1.5">
                  <Check className="w-3 h-3 text-[#10B981] flex-shrink-0" />
                  <span><strong>TDS Offsets:</strong> Automatic computation of Form 16A deductions.</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Check className="w-3 h-3 text-[#10B981] flex-shrink-0" />
                  <span><strong>IRN Validation:</strong> Invoice Reference Number reconciliation.</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ComplianceModal;
