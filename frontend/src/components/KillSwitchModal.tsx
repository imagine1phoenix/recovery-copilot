import React from 'react';
import { AlertOctagon } from 'lucide-react';
import type { KillSwitchStatus } from '../types';

interface KillSwitchModalProps {
  isOpen: boolean;
  onClose: () => void;
  status: KillSwitchStatus | null;
  onToggle: (active: boolean, reason?: string) => Promise<void>;
  isToggling?: boolean;
}

export const KillSwitchModal: React.FC<KillSwitchModalProps> = ({
  isOpen,
  onClose,
  status,
  onToggle,
  isToggling = false,
}) => {
  if (!isOpen) return null;

  const isActive = status?.is_active ?? false;

  const handleAction = async () => {
    await onToggle(!isActive, 'Safety review / Operations override');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[4px] animate-fade-in select-none">
      {/* Modal Container (420px wide, surface-1, 1px border-default, 12px radius) */}
      <div className="w-full max-w-[420px] bg-[#111113] border border-[rgba(255,255,255,0.09)] rounded-[12px] shadow-2xl overflow-hidden animate-fade-in flex flex-col">
        {/* Header / Content (padding 24px, no border) */}
        <div className="p-6">
          <AlertOctagon className="w-5 h-5 text-[#EF4444]" />

          <div className="mt-3 text-[16px] font-medium text-[#EDEDEE]">
            {isActive ? 'Restore autonomous agent operations?' : 'Halt all agent activity?'}
          </div>

          <p className="mt-2 text-[13px] text-[#9E9EA7] leading-[1.55]">
            {isActive
              ? 'This will resume the autonomous recovery pipeline and reactivate Claude Sonnet 4 decisioning across new payment failures.'
              : 'This will pause the recovery pipeline and route all pending transactions to the human review queue. Active nudges will not be recalled.'}
          </p>
        </div>

        {/* Footer (padding 16px 24px, 1px border-subtle top, flex justify-end gap 8px) */}
        <div className="px-6 py-4 border-t border-[rgba(255,255,255,0.06)] flex items-center justify-end gap-2 bg-[#111113]">
          <button
            type="button"
            onClick={onClose}
            disabled={isToggling}
            className="h-8 px-3 rounded-[6px] text-[12px] text-[#9E9EA7] hover:text-[#EDEDEE] hover:bg-[#17171A] transition-colors cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleAction}
            disabled={isToggling}
            className={`h-8 px-3 rounded-[6px] text-[12px] font-medium text-white transition-colors cursor-pointer disabled:opacity-50 ${
              isActive
                ? 'bg-[#10B981] hover:bg-[#059669]'
                : 'bg-[#EF4444] hover:bg-[#DC2626]'
            }`}
          >
            {isToggling ? 'Updating...' : isActive ? 'Resume pipeline' : 'Halt pipeline'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default KillSwitchModal;
