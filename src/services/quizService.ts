import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
  onSnapshot,
} from 'firebase/firestore';
import { SAMPLE_QUIZZES } from '../data/sampleQuizzes';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { Quiz, QuizAttempt, QuizQuestion, SubmittedReason } from '../types';
import { clearPendingSubmission, readPendingSubmissions } from '../utils/submissionBackup';

function clampString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

function clampInt(value: number, min: number, max: number): number {
  const n = Math.round(Number.isFinite(value) ? value : min);
  return Math.max(min, Math.min(max, n));
}

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || `id_${Date.now()}`;
}

export function generateAttemptId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `att_${Date.now()}_${rand}`;
}

export function calculateScore(
  questions: QuizQuestion[],
  answers: Record<string, number>,
): { score: number; totalQuestions: number; percentage: number } {
  const totalQuestions = Math.max(1, questions.length);
  let score = 0;
  for (const q of questions) {
    if (answers[q.id] === q.correctIndex) {
      score += 1;
    }
  }
  const percentage = Math.round((score / totalQuestions) * 100);
  return { score, totalQuestions, percentage };
}

export function subscribePublishedQuizzes(
  onData: (quizzes: Quiz[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'quizzes';
  const q = query(
    collection(db, path),
    where('isPublished', '==', true),
    limit(50),
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: Quiz[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Quiz, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    },
  );
}

export function subscribeAllQuizzes(
  onData: (quizzes: Quiz[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'quizzes';
  const q = query(collection(db, path), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const items: Quiz[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Quiz, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    },
  );
}

export async function seedSampleQuizzes(adminUid: string): Promise<number> {
  const path = 'quizzes';
  let created = 0;
  for (const seed of SAMPLE_QUIZZES) {
    const ref = doc(db, path, seed.id);
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) continue;
      await setDoc(ref, {
        title: clampString(seed.title, 120),
        subject: clampString(seed.subject, 60),
        description: clampString(seed.description, 500),
        durationSeconds: clampInt(seed.durationSeconds, 30, 7200),
        questionCount: seed.questions.length,
        questions: seed.questions,
        isPublished: true,
        createdBy: sanitizeId(adminUid),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      created += 1;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${path}/${seed.id}`);
    }
  }
  return created;
}

export async function createQuiz(
  adminUid: string,
  input: {
    title: string;
    subject: string;
    description: string;
    durationSeconds: number;
    questions: QuizQuestion[];
    isPublished: boolean;
  },
): Promise<string> {
  const quizId = `quiz_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `quizzes/${quizId}`;
  const cleanedQuestions = input.questions.slice(0, 200).map((q, idx) => ({
    id: sanitizeId(q.id || `q${idx + 1}`).slice(0, 64),
    prompt: clampString(q.prompt, 500),
    options: q.options.slice(0, 6).map((opt) => clampString(opt, 240)),
    correctIndex: clampInt(q.correctIndex, 0, Math.max(0, q.options.length - 1)),
  }));

  try {
    await setDoc(doc(db, 'quizzes', quizId), {
      title: clampString(input.title, 120),
      subject: clampString(input.subject, 60),
      description: clampString(input.description, 500),
      durationSeconds: clampInt(input.durationSeconds, 30, 7200),
      questionCount: cleanedQuestions.length,
      questions: cleanedQuestions,
      isPublished: Boolean(input.isPublished),
      createdBy: sanitizeId(adminUid),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return quizId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateQuiz(
  quizId: string,
  input: {
    title: string;
    subject: string;
    description: string;
    durationSeconds: number;
    questions: QuizQuestion[];
    isPublished: boolean;
  },
): Promise<void> {
  const path = `quizzes/${quizId}`;
  const cleanedQuestions = input.questions.slice(0, 200).map((q, idx) => ({
    id: sanitizeId(q.id || `q${idx + 1}`).slice(0, 64),
    prompt: clampString(q.prompt, 500),
    options: q.options.slice(0, 6).map((opt) => clampString(opt, 240)),
    correctIndex: clampInt(q.correctIndex, 0, Math.max(0, q.options.length - 1)),
  }));

  try {
    await updateDoc(doc(db, 'quizzes', quizId), {
      title: clampString(input.title, 120),
      subject: clampString(input.subject, 60),
      description: clampString(input.description, 500),
      durationSeconds: clampInt(input.durationSeconds, 30, 7200),
      questionCount: cleanedQuestions.length,
      questions: cleanedQuestions,
      isPublished: Boolean(input.isPublished),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleQuizPublished(quizId: string, isPublished: boolean): Promise<void> {
  const path = `quizzes/${quizId}`;
  try {
    await updateDoc(doc(db, 'quizzes', quizId), {
      isPublished,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteQuiz(quizId: string): Promise<void> {
  const path = `quizzes/${quizId}`;
  try {
    await deleteDoc(doc(db, 'quizzes', quizId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface SubmitAttemptInput {
  attemptId: string;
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
}

export async function saveAttemptToFirestore(input: SubmitAttemptInput): Promise<void> {
  const safeId = sanitizeId(input.attemptId);
  const path = `attempts/${safeId}`;

  const safeAnswers: Record<string, number> = {};
  const entries = Object.entries(input.answers).slice(0, 200);
  for (const [k, v] of entries) {
    safeAnswers[sanitizeId(k).slice(0, 64)] = clampInt(v, 0, 10);
  }

  const totalQuestions = clampInt(input.totalQuestions, 1, 200);
  const score = clampInt(input.score, 0, totalQuestions);
  const percentage = clampInt(input.percentage, 0, 100);
  const durationSeconds = clampInt(input.durationSeconds, 30, 7200);
  const timeSpentSeconds = clampInt(input.timeSpentSeconds, 0, 7200);
  const trimmedRoll = input.rollNumber ? clampString(input.rollNumber, 40) : '';

  const payload: Record<string, unknown> = {
    quizId: sanitizeId(input.quizId),
    quizTitle: clampString(input.quizTitle, 120) || 'Untitled Quiz',
    quizSubject: clampString(input.quizSubject, 60) || 'General',
    studentUid: sanitizeId(input.studentUid),
    studentName: clampString(input.studentName, 120) || 'Student',
    studentEmail: clampString(input.studentEmail, 160),
    answers: safeAnswers,
    score,
    totalQuestions,
    percentage,
    durationSeconds,
    timeSpentSeconds,
    submittedReason: input.submittedReason,
    startedAtMs: Math.max(1, Math.floor(input.startedAtMs)),
    submittedAt: serverTimestamp(),
  };

  if (trimmedRoll.length > 0) {
    payload.rollNumber = trimmedRoll;
  }

  try {
    await setDoc(doc(db, 'attempts', safeId), payload);
    clearPendingSubmission(safeId);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

let activeFlushPromise: Promise<{ flushedCount: number; syncedIds: string[] }> | null = null;

function withNetworkTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timerId = window.setTimeout(() => {
      reject(new Error('Network request timed out while contacting Firestore.'));
    }, timeoutMs);
    promise.then(
      (value) => {
        window.clearTimeout(timerId);
        resolve(value);
      },
      (error) => {
        window.clearTimeout(timerId);
        reject(error);
      },
    );
  });
}

export async function flushPendingSubmissions(
  currentUserUid: string,
): Promise<{ flushedCount: number; syncedIds: string[] }> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { flushedCount: 0, syncedIds: [] };
  }
  if (activeFlushPromise) {
    return activeFlushPromise;
  }

  activeFlushPromise = (async () => {
    const backups = readPendingSubmissions().filter(
      (item) => item.payload.studentUid === currentUserUid,
    );
    let flushedCount = 0;
    const syncedIds: string[] = [];

    for (const backup of backups) {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        break;
      }
      try {
        const ref = doc(db, 'attempts', sanitizeId(backup.attemptId));
        const snap = await withNetworkTimeout(getDoc(ref), 12000);
        if (snap.exists()) {
          clearPendingSubmission(backup.attemptId);
          syncedIds.push(backup.attemptId);
          continue;
        }
        await withNetworkTimeout(
          saveAttemptToFirestore({
            attemptId: backup.attemptId,
            ...backup.payload,
          }),
          12000,
        );
        flushedCount += 1;
        syncedIds.push(backup.attemptId);
      } catch (error) {
        console.warn('Could not flush pending submission yet:', error);
      }
    }

    return { flushedCount, syncedIds };
  })();

  try {
    return await activeFlushPromise;
  } finally {
    activeFlushPromise = null;
  }
}

export function subscribeStudentAttempts(
  studentUid: string,
  onData: (attempts: QuizAttempt[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'attempts';
  const q = query(
    collection(db, path),
    where('studentUid', '==', studentUid),
    limit(50),
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: QuizAttempt[] = snap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<QuizAttempt, 'id'>),
        }))
        .sort((a, b) => {
          const aTime = a.submittedAt?.toMillis?.() ?? a.startedAtMs;
          const bTime = b.submittedAt?.toMillis?.() ?? b.startedAtMs;
          return bTime - aTime;
        });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    },
  );
}

export function subscribeAllAttempts(
  onData: (attempts: QuizAttempt[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'attempts';
  const q = query(
    collection(db, path),
    orderBy('submittedAt', 'desc'),
    limit(100),
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: QuizAttempt[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<QuizAttempt, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    },
  );
}

export async function deleteAttempt(attemptId: string): Promise<void> {
  const path = `attempts/${attemptId}`;
  try {
    await deleteDoc(doc(db, 'attempts', attemptId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function checkIsAdminInFirestore(uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function fetchAllAttemptsOnce(): Promise<QuizAttempt[]> {
  const path = 'attempts';
  try {
    const q = query(collection(db, path), orderBy('submittedAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<QuizAttempt, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveUserProfile(
  uid: string,
  name: string,
  email: string,
): Promise<void> {
  const safeUid = sanitizeId(uid);
  const path = `users/${safeUid}`;
  try {
    await setDoc(doc(db, 'users', safeUid), {
      name: clampString(name, 120) || 'Student',
      email: clampString(email, 160),
      role: 'student',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function getUserProfileName(uid: string): Promise<string | null> {
  try {
    const snap = await getDoc(doc(db, 'users', sanitizeId(uid)));
    if (!snap.exists()) return null;
    const data = snap.data() as { name?: unknown };
    return typeof data.name === 'string' && data.name.trim() ? data.name.trim() : null;
  } catch {
    return null;
  }
}
