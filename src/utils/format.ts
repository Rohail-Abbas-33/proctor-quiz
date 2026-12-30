import type { Timestamp } from 'firebase/firestore';
import type { QuizAttempt, SubmittedReason } from '../types';

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatMinutesLabel(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  if (safe < 60) {
    return `${safe} Second${safe === 1 ? '' : 's'}`;
  }
  const mins = Math.round(safe / 60);
  return `${mins} Minute${mins === 1 ? '' : 's'}`;
}

export function formatTimestamp(ts?: Timestamp | null, fallbackMs?: number): string {
  const date = ts ? ts.toDate() : fallbackMs ? new Date(fallbackMs) : null;
  if (!date || Number.isNaN(date.getTime())) return 'Pending';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export const PASS_PERCENTAGE_THRESHOLD = 50;

export function isPassingPercentage(percentage: number): boolean {
  return percentage >= PASS_PERCENTAGE_THRESHOLD;
}

export function getSubmissionStatusMeta(reason: SubmittedReason): {
  label: string;
  shortLabel: string;
  code: SubmittedReason;
  textClass: string;
  surfaceClass: string;
} {
  switch (reason) {
    case 'manual':
      return {
        label: 'Normal submission',
        shortLabel: 'Manual',
        code: 'manual',
        textClass: 'text-emerald-700',
        surfaceClass: 'bg-emerald-50 border-emerald-200 text-emerald-800',
      };
    case 'tab_switched_or_minimized':
      return {
        label: 'Auto-submitted (tab switched or minimized)',
        shortLabel: 'Tab Switched',
        code: 'tab_switched_or_minimized',
        textClass: 'text-red-700',
        surfaceClass: 'bg-red-50 border-red-200 text-red-800',
      };
    case 'time_up':
      return {
        label: 'Auto-submitted (time expired)',
        shortLabel: 'Time Up',
        code: 'time_up',
        textClass: 'text-amber-700',
        surfaceClass: 'bg-amber-50 border-amber-200 text-amber-800',
      };
  }
}

export function exportAttemptsToCsv(attempts: QuizAttempt[]): void {
  const escape = (val: string | number) => {
    const str = String(val);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const headers = [
    'Roll No',
    'Student Name',
    'Student Email',
    'Quiz Title',
    'Subject',
    'Score',
    'Total Questions',
    'Percentage',
    'Result',
    'Time Taken',
    'Time Taken (s)',
    'Submission Status',
    'Submitted Reason Code',
    'Date/Time',
  ];

  const rows = attempts.map((a) => {
    const meta = getSubmissionStatusMeta(a.submittedReason);
    return [
      a.rollNumber || 'N/A',
      a.studentName,
      a.studentEmail,
      a.quizTitle,
      a.quizSubject,
      a.score,
      a.totalQuestions,
      `${a.percentage}%`,
      isPassingPercentage(a.percentage) ? 'Pass' : 'Fail',
      formatDuration(a.timeSpentSeconds),
      a.timeSpentSeconds,
      meta.shortLabel,
      a.submittedReason,
      formatTimestamp(a.submittedAt, a.startedAtMs + a.timeSpentSeconds * 1000),
    ];
  });

  // Prefix UTF-8 BOM so Microsoft Excel detects Unicode properly
  const csv = `\uFEFF${[headers, ...rows].map((row) => row.map(escape).join(',')).join('\r\n')}`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `proctorquiz-results-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
