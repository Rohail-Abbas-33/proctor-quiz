import type { ActiveAttemptSnapshot, PendingSubmissionBackup } from '../types';

const BACKUP_QUEUE_KEY = 'proctorquiz_pending_submissions_v1';
export const PENDING_SUBMISSION_KEY = 'pendingSubmission';
export const ACTIVE_ATTEMPT_KEY = 'proctorquiz_active_attempt_v1';

function isValidPendingBackup(value: unknown): value is PendingSubmissionBackup {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<PendingSubmissionBackup>;
  return (
    typeof candidate.attemptId === 'string' &&
    candidate.attemptId.length > 0 &&
    typeof candidate.payload === 'object' &&
    candidate.payload !== null &&
    typeof candidate.payload.studentUid === 'string' &&
    typeof candidate.payload.quizId === 'string'
  );
}

function readQueueOnly(): PendingSubmissionBackup[] {
  try {
    const raw = window.localStorage.getItem(BACKUP_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isValidPendingBackup) : [];
  } catch {
    return [];
  }
}

export function readPendingSubmissions(): PendingSubmissionBackup[] {
  const merged = readQueueOnly();
  try {
    const rawSingle = window.localStorage.getItem(PENDING_SUBMISSION_KEY);
    if (rawSingle) {
      const parsed = JSON.parse(rawSingle);
      if (
        isValidPendingBackup(parsed) &&
        !merged.some((item) => item.attemptId === parsed.attemptId)
      ) {
        merged.push(parsed);
      }
    }
  } catch {
    // Ignore malformed storage entries
  }
  return merged;
}

export function savePendingSubmission(backup: PendingSubmissionBackup): void {
  try {
    window.localStorage.setItem(PENDING_SUBMISSION_KEY, JSON.stringify(backup));
    const existing = readQueueOnly().filter(
      (item) => item.attemptId !== backup.attemptId,
    );
    existing.push(backup);
    window.localStorage.setItem(BACKUP_QUEUE_KEY, JSON.stringify(existing.slice(-20)));
  } catch {
    // Ignore storage quota errors during unload
  }
}

export function clearPendingSubmission(attemptId: string): void {
  try {
    const remaining = readQueueOnly().filter(
      (item) => item.attemptId !== attemptId,
    );
    if (remaining.length === 0) {
      window.localStorage.removeItem(BACKUP_QUEUE_KEY);
    } else {
      window.localStorage.setItem(BACKUP_QUEUE_KEY, JSON.stringify(remaining));
    }

    const rawSingle = window.localStorage.getItem(PENDING_SUBMISSION_KEY);
    if (rawSingle) {
      const parsed = JSON.parse(rawSingle);
      if (!isValidPendingBackup(parsed) || parsed.attemptId === attemptId) {
        window.localStorage.removeItem(PENDING_SUBMISSION_KEY);
      }
    }
  } catch {
    try {
      window.localStorage.removeItem(PENDING_SUBMISSION_KEY);
    } catch {
      // Ignore storage errors
    }
  }
}

export function saveActiveAttemptSnapshot(snapshot: ActiveAttemptSnapshot): void {
  try {
    window.localStorage.setItem(ACTIVE_ATTEMPT_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearActiveAttemptSnapshot(): void {
  try {
    window.localStorage.removeItem(ACTIVE_ATTEMPT_KEY);
  } catch {
    // Ignore storage errors
  }
}
