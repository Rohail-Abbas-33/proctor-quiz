import type { PendingSubmissionBackup } from '../types';

const BACKUP_KEY = 'proctorquiz_pending_submissions_v1';

export function readPendingSubmissions(): PendingSubmissionBackup[] {
  try {
    const raw = window.localStorage.getItem(BACKUP_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PendingSubmissionBackup[]) : [];
  } catch {
    return [];
  }
}

export function savePendingSubmission(backup: PendingSubmissionBackup): void {
  try {
    const existing = readPendingSubmissions().filter(
      (item) => item.attemptId !== backup.attemptId,
    );
    existing.push(backup);
    window.localStorage.setItem(BACKUP_KEY, JSON.stringify(existing.slice(-20)));
  } catch {
    // Ignore storage quota errors during unload
  }
}

export function clearPendingSubmission(attemptId: string): void {
  try {
    const remaining = readPendingSubmissions().filter(
      (item) => item.attemptId !== attemptId,
    );
    if (remaining.length === 0) {
      window.localStorage.removeItem(BACKUP_KEY);
    } else {
      window.localStorage.setItem(BACKUP_KEY, JSON.stringify(remaining));
    }
  } catch {
    // Ignore storage errors
  }
}
