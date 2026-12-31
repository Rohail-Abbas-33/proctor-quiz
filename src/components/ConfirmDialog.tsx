import { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmDialogProps {
  title: string;
  description: string;
  detail?: string;
  confirmLabel: string;
  isBusy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  title,
  description,
  detail,
  confirmLabel,
  isBusy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isBusy) {
        onCancel();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isBusy, onCancel]);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B1120]/65 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      onClick={() => {
        if (!isBusy) onCancel();
      }}
    >
      <div
        className="royal-glass-warm rounded-2xl max-w-md w-full p-6 sm:p-7 shadow-2xl animate-modal-pop"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 mb-3.5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FFF1F2] border border-[#FECDD3] flex items-center justify-center text-[#E11D48] shrink-0">
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2
              id="confirm-dialog-title"
              className="font-['Times_New_Roman',Times,serif] text-[22px] font-bold tracking-tight text-slate-950 pt-1"
            >
              {title}
            </h2>
          </div>
          <button
            type="button"
            disabled={isBusy}
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="p-1.5 text-slate-600 hover:text-slate-950 hover:bg-[#EEF2FF] active:scale-95 rounded-lg transition-all duration-200 ease-out cursor-pointer disabled:opacity-50"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <p className="font-['Lora',Georgia,serif] text-[15px] font-normal text-slate-700 leading-relaxed mb-4">
          {description}
        </p>

        {detail && (
          <div className="bg-[#F8FAFC] border border-[#DBEAFE] rounded-xl px-4 py-3 text-[13.5px] text-[#172033] font-medium mb-6">
            {detail}
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-1">
          <button
            type="button"
            disabled={isBusy}
            onClick={onCancel}
            className="px-4.5 py-2.5 text-[14px] font-semibold text-[#172033] bg-white border border-[#CBD5E1] rounded-xl hover:bg-[#F1F5F9] hover:border-[#93C5FD] active:scale-[0.98] transition-all duration-200 ease-out cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={onConfirm}
            className="px-5 py-2.5 text-[14px] font-semibold text-white bg-[#E11D48] rounded-xl hover:bg-[#BE123C] active:bg-[#9F1239] active:scale-[0.98] transition-all duration-200 ease-out cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            {isBusy ? 'Deleting...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
