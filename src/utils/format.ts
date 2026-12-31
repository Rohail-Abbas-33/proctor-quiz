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

const MINOR_TITLE_WORDS = new Set([
  'a', 'an', 'the', 'and', 'but', 'or', 'nor', 'for', 'yet', 'so',
  'at', 'by', 'in', 'of', 'on', 'to', 'up', 'as', 'is', 'if', 'via',
  'per', 'with', 'from', 'into', 'over', 'than',
]);

/**
 * Formats text into clean Title Case for royal MCQ typography while preserving
 * uppercase acronyms (e.g. HTML, HTTP, API, DOM, LIFO) and big-O math notation.
 */
export function toTitleCase(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  const words = trimmed.split(/\s+/);
  return words
    .map((word, index) => {
      // Preserve math/code tokens like O(1), O(log, <link>, document.hidden, P(A
      if (
        /[()<>._=/×−^]/.test(word) ||
        (word.length >= 2 && word === word.toUpperCase() && /[A-Z]/.test(word))
      ) {
        return word;
      }
      const lower = word.toLowerCase();
      if (index > 0 && index < words.length - 1 && MINOR_TITLE_WORDS.has(lower)) {
        return lower;
      }
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
}

export function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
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
        textClass: 'text-[#059669]',
        surfaceClass: 'bg-[#ECFDF5] border-[#A7F3D0] text-[#059669]',
      };
    case 'tab_switched_or_minimized':
      return {
        label: 'Auto-submitted (tab switched or minimized)',
        shortLabel: 'Tab Switched',
        code: 'tab_switched_or_minimized',
        textClass: 'text-[#E11D48]',
        surfaceClass: 'bg-[#FFF1F2] border-[#FECDD3] text-[#E11D48]',
      };
    case 'time_up':
      return {
        label: 'Auto-submitted (time expired)',
        shortLabel: 'Time Up',
        code: 'time_up',
        textClass: 'text-[#D97706]',
        surfaceClass: 'bg-[#FFFBEB] border-[#FDE68A] text-[#D97706]',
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
