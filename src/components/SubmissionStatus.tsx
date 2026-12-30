import { AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import type { SubmittedReason } from '../types';
import { getSubmissionStatusMeta } from '../utils/format';

interface SubmissionStatusProps {
  reason: SubmittedReason;
  showCode?: boolean;
  badge?: boolean;
}

export function SubmissionStatus({
  reason,
  showCode = true,
  badge = true,
}: SubmissionStatusProps) {
  const meta = getSubmissionStatusMeta(reason);

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <span
        className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${
          badge
            ? `px-2.5 py-1 rounded-md border ${meta.surfaceClass}`
            : meta.textClass
        }`}
      >
        {reason === 'manual' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
        {reason === 'tab_switched_or_minimized' && (
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        )}
        {reason === 'time_up' && <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
        <span>{meta.shortLabel}</span>
      </span>
      {showCode && (
        <span className="text-[11px] font-mono text-slate-500 whitespace-nowrap">
          {meta.code}
        </span>
      )}
    </div>
  );
}
