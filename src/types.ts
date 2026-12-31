import type { Timestamp } from 'firebase/firestore';

export type SubmittedReason = 'manual' | 'tab_switched_or_minimized' | 'time_up';

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
}

export interface Quiz {
  id: string;
  title: string;
  subject: string;
  description: string;
  durationSeconds: number;
  questionCount: number;
  questions: QuizQuestion[];
  isPublished: boolean;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface QuizAttempt {
  id: string;
  quizId: string;
  quizTitle: string;
  quizSubject: string;
  studentUid: string;
  studentName: string;
  studentEmail: string;
  rollNumber?: string;
  answers: Record<string, number>;
  score: number;
  totalQuestions: number;
  percentage: number;
  durationSeconds: number;
  timeSpentSeconds: number;
  submittedReason: SubmittedReason;
  startedAtMs: number;
  submittedAt?: Timestamp | null;
}

export interface PendingSubmissionBackup {
  attemptId: string;
  payload: Omit<QuizAttempt, 'id' | 'submittedAt'>;
  savedAtMs: number;
}

export interface ActiveAttemptSnapshot {
  attemptId: string;
  quizId: string;
  userId: string;
  studentName: string;
  studentEmail: string;
  rollNumber: string;
  answers: Record<string, number>;
  startTime: number;
  timeLeft: number;
  inProgress: true;
  savedAtMs: number;
}

export type AppView = 'catalog' | 'my-attempts' | 'admin';
