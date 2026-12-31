import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Flag,
  RefreshCw,
  WifiOff,
  X,
  XCircle,
} from 'lucide-react';
import {
  calculateScore,
  generateAttemptId,
  saveAttemptToFirestore,
} from '../services/quizService';
import type { Quiz, SubmittedReason } from '../types';
import {
  formatDuration,
  isPassingPercentage,
  shuffleArray,
  toTitleCase,
} from '../utils/format';
import {
  clearActiveAttemptSnapshot,
  saveActiveAttemptSnapshot,
  savePendingSubmission,
} from '../utils/submissionBackup';
import { FallingQuizElements } from './FallingQuizElements';
import { QuestionReview } from './QuestionReview';
import { SubmissionStatus } from './SubmissionStatus';

interface QuizRunnerProps {
  quiz: Quiz;
  user: User;
  syncedAttemptIds?: string[];
  onExit: () => void;
  onViewMyAttempts: () => void;
}

interface ShuffledOption {
  text: string;
  originalIndex: number;
}

interface ShuffledQuestion {
  id: string;
  prompt: string;
  options: ShuffledOption[];
}

type RunnerPhase = 'instructions' | 'in_progress' | 'submitting' | 'submitted';

const LAST_ROLL_STORAGE_KEY = 'proctorquiz_last_roll_number';

const OPTION_THEME_STYLES: Record<
  number,
  {
    selectedContainer: string;
    selectedBadge: string;
    idleContainer: string;
    idleBadge: string;
    focusRing: string;
  }
> = {
  0: {
    selectedContainer:
      'bg-blue-100 text-blue-950 border-blue-400 shadow-md shadow-blue-200/50 -translate-y-0.5',
    selectedBadge: 'bg-blue-600 text-white border-blue-600',
    idleContainer:
      'bg-white/90 border-slate-300 text-[#172033] hover:bg-blue-100/90 hover:text-blue-950 hover:border-blue-400 hover:shadow-md hover:shadow-blue-200/50 hover:-translate-y-0.5',
    idleBadge:
      'bg-blue-50 border-blue-200 text-blue-700 group-hover:bg-blue-600 group-hover:text-white group-hover:border-blue-600',
    focusRing: 'focus-visible:ring-blue-500',
  },
  1: {
    selectedContainer:
      'bg-emerald-100 text-emerald-950 border-emerald-400 shadow-md shadow-emerald-200/50 -translate-y-0.5',
    selectedBadge: 'bg-emerald-600 text-white border-emerald-600',
    idleContainer:
      'bg-white/90 border-slate-300 text-[#172033] hover:bg-emerald-100/90 hover:text-emerald-950 hover:border-emerald-400 hover:shadow-md hover:shadow-emerald-200/50 hover:-translate-y-0.5',
    idleBadge:
      'bg-emerald-50 border-emerald-200 text-emerald-700 group-hover:bg-emerald-600 group-hover:text-white group-hover:border-emerald-600',
    focusRing: 'focus-visible:ring-emerald-500',
  },
  2: {
    selectedContainer:
      'bg-amber-100 text-amber-950 border-amber-400 shadow-md shadow-amber-200/50 -translate-y-0.5',
    selectedBadge: 'bg-amber-500 text-slate-950 border-amber-500',
    idleContainer:
      'bg-white/90 border-slate-300 text-[#172033] hover:bg-amber-100/90 hover:text-amber-950 hover:border-amber-400 hover:shadow-md hover:shadow-amber-200/50 hover:-translate-y-0.5',
    idleBadge:
      'bg-amber-50 border-amber-200 text-amber-800 group-hover:bg-amber-500 group-hover:text-slate-950 group-hover:border-amber-500',
    focusRing: 'focus-visible:ring-amber-500',
  },
  3: {
    selectedContainer:
      'bg-indigo-100 text-indigo-950 border-indigo-400 shadow-md shadow-indigo-200/50 -translate-y-0.5',
    selectedBadge: 'bg-indigo-600 text-white border-indigo-600',
    idleContainer:
      'bg-white/90 border-slate-300 text-[#172033] hover:bg-indigo-100/90 hover:text-indigo-950 hover:border-indigo-400 hover:shadow-md hover:shadow-indigo-200/50 hover:-translate-y-0.5',
    idleBadge:
      'bg-indigo-50 border-indigo-200 text-indigo-700 group-hover:bg-indigo-600 group-hover:text-white group-hover:border-indigo-600',
    focusRing: 'focus-visible:ring-indigo-500',
  },
};

function buildShuffledQuestions(quiz: Quiz): ShuffledQuestion[] {
  return shuffleArray(quiz.questions).map((q) => ({
    id: q.id,
    prompt: q.prompt,
    options: shuffleArray(
      q.options.map((text, originalIndex) => ({
        text,
        originalIndex,
      })),
    ),
  }));
}

const OFFLINE_SAVE_MESSAGE =
  "Connection lost — your answers are safely saved on this device and will auto-submit as soon as you're back online.";

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timerId = window.setTimeout(() => {
      reject(new Error('Submission timed out while reaching Firestore.'));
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

export function QuizRunner({
  quiz,
  user,
  syncedAttemptIds = [],
  onExit,
  onViewMyAttempts,
}: QuizRunnerProps) {
  const defaultName = user.displayName?.trim() || user.email?.split('@')[0] || 'Student';

  const [phase, setPhase] = useState<RunnerPhase>('instructions');
  const [studentNameInput, setStudentNameInput] = useState(defaultName);
  const [rollNumber, setRollNumber] = useState(() => {
    try {
      return window.localStorage.getItem(LAST_ROLL_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [acknowledged, setAcknowledged] = useState(false);

  const [sessionQuestions, setSessionQuestions] = useState<ShuffledQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [markedForReview, setMarkedForReview] = useState<Record<string, boolean>>({});
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [isMobilePaletteOpen, setIsMobilePaletteOpen] = useState(true);
  const [timeRemaining, setTimeRemaining] = useState(quiz.durationSeconds);
  const [submittedReason, setSubmittedReason] = useState<SubmittedReason | null>(null);
  const [submittedAnswers, setSubmittedAnswers] = useState<Record<string, number>>({});
  const [resultSummary, setResultSummary] = useState<{
    studentName: string;
    rollNumber: string;
    score: number;
    totalQuestions: number;
    percentage: number;
    timeSpentSeconds: number;
  } | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isRetryingSave, setIsRetryingSave] = useState(false);
  const [autoSyncedConfirmed, setAutoSyncedConfirmed] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  // Refs prevent stale closures inside Page Visibility / pagehide listeners
  const phaseRef = useRef<RunnerPhase>('instructions');
  const answersRef = useRef<Record<string, number>>({});
  const studentNameRef = useRef<string>(defaultName);
  const rollNumberRef = useRef<string>(rollNumber);
  const startedAtMsRef = useRef<number>(0);
  const attemptIdRef = useRef<string>('');
  const hasSubmittedRef = useRef(false);
  const lastPayloadRef = useRef<Parameters<typeof saveAttemptToFirestore>[0] | null>(null);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    studentNameRef.current = studentNameInput.trim() || defaultName;
  }, [studentNameInput, defaultName]);

  useEffect(() => {
    rollNumberRef.current = rollNumber.trim();
  }, [rollNumber]);

  // Track live browser connectivity for the non-blocking offline banner
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Continuously save active attempt snapshot to localStorage while exam is in progress
  useEffect(() => {
    if (phase !== 'in_progress' || !attemptIdRef.current) return;
    saveActiveAttemptSnapshot({
      attemptId: attemptIdRef.current,
      quizId: quiz.id,
      userId: user.uid,
      studentName: studentNameInput.trim() || defaultName,
      studentEmail: user.email || '',
      rollNumber: rollNumber.trim(),
      answers,
      startTime: startedAtMsRef.current || Date.now(),
      timeLeft: timeRemaining,
      inProgress: true,
      savedAtMs: Date.now(),
    });
  }, [
    phase,
    quiz.id,
    user.uid,
    user.email,
    studentNameInput,
    defaultName,
    rollNumber,
    answers,
    timeRemaining,
  ]);

  // Clear the offline amber notice automatically once App syncs this attempt
  useEffect(() => {
    const currentAttemptId = attemptIdRef.current;
    if (
      phase === 'submitted' &&
      saveError &&
      currentAttemptId &&
      syncedAttemptIds.includes(currentAttemptId)
    ) {
      setSaveError(null);
      setAutoSyncedConfirmed(true);
    }
  }, [phase, saveError, syncedAttemptIds]);

  const activeQuestions = useMemo<ShuffledQuestion[]>(() => {
    if (sessionQuestions.length > 0) return sessionQuestions;
    return quiz.questions.map((q) => ({
      id: q.id,
      prompt: q.prompt,
      options: q.options.map((text, originalIndex) => ({
        text,
        originalIndex,
      })),
    }));
  }, [sessionQuestions, quiz.questions]);

  const submitQuiz = useCallback(
    async (reason: SubmittedReason) => {
      if (hasSubmittedRef.current || phaseRef.current !== 'in_progress') {
        return;
      }

      hasSubmittedRef.current = true;
      phaseRef.current = 'submitting';
      setPhase('submitting');
      setSubmittedReason(reason);
      setSaveError(null);

      const now = Date.now();
      const elapsed = Math.max(
        0,
        Math.min(quiz.durationSeconds, Math.round((now - startedAtMsRef.current) / 1000)),
      );
      const snapshotAnswers = { ...answersRef.current };
      const { score, totalQuestions, percentage } = calculateScore(
        quiz.questions,
        snapshotAnswers,
      );

      const finalStudentName = studentNameRef.current || defaultName;
      const finalRollNumber = rollNumberRef.current || 'N/A';
      const studentEmail = user.email || '';

      const payload: Parameters<typeof saveAttemptToFirestore>[0] = {
        attemptId: attemptIdRef.current || generateAttemptId(),
        quizId: quiz.id,
        quizTitle: quiz.title,
        quizSubject: quiz.subject,
        studentUid: user.uid,
        studentName: finalStudentName,
        studentEmail,
        rollNumber: finalRollNumber,
        answers: snapshotAnswers,
        score,
        totalQuestions,
        percentage,
        durationSeconds: quiz.durationSeconds,
        timeSpentSeconds: elapsed,
        submittedReason: reason,
        startedAtMs: startedAtMsRef.current || now,
      };

      lastPayloadRef.current = payload;
      setSubmittedAnswers(snapshotAnswers);
      setResultSummary({
        studentName: finalStudentName,
        rollNumber: finalRollNumber,
        score,
        totalQuestions,
        percentage,
        timeSpentSeconds: elapsed,
      });

      // Synchronously back up the final payload under `pendingSubmission` and the queue
      // before clearing the active snapshot so offline/refresh/close never loses answers
      savePendingSubmission({
        attemptId: payload.attemptId,
        savedAtMs: now,
        payload: {
          quizId: payload.quizId,
          quizTitle: payload.quizTitle,
          quizSubject: payload.quizSubject,
          studentUid: payload.studentUid,
          studentName: payload.studentName,
          studentEmail: payload.studentEmail,
          rollNumber: payload.rollNumber,
          answers: payload.answers,
          score: payload.score,
          totalQuestions: payload.totalQuestions,
          percentage: payload.percentage,
          durationSeconds: payload.durationSeconds,
          timeSpentSeconds: payload.timeSpentSeconds,
          submittedReason: payload.submittedReason,
          startedAtMs: payload.startedAtMs,
        },
      });
      clearActiveAttemptSnapshot();

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setSaveError(OFFLINE_SAVE_MESSAGE);
        phaseRef.current = 'submitted';
        setPhase('submitted');
        return;
      }

      try {
        await withTimeout(saveAttemptToFirestore(payload), 12000);
        setAutoSyncedConfirmed(false);
        phaseRef.current = 'submitted';
        setPhase('submitted');
      } catch {
        setSaveError(OFFLINE_SAVE_MESSAGE);
        phaseRef.current = 'submitted';
        setPhase('submitted');
      }
    },
    [quiz, user, defaultName],
  );

  // Anti-cheat: STRICTLY Page Visibility API + pagehide + beforeunload.
  // NO window.onblur or blur listeners so browser side panels remain usable.
  useEffect(() => {
    if (phase !== 'in_progress') return;

    const handleVisibilityChange = () => {
      if (document.hidden && phaseRef.current === 'in_progress') {
        void submitQuiz('tab_switched_or_minimized');
      }
    };

    const handlePageHide = () => {
      if (phaseRef.current === 'in_progress') {
        void submitQuiz('tab_switched_or_minimized');
      }
    };

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (phaseRef.current === 'in_progress') {
        event.preventDefault();
        event.returnValue = '';
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [phase, submitQuiz]);

  // Countdown timer ticks strictly in local state (never writes to Firestore per tick)
  useEffect(() => {
    if (phase !== 'in_progress') return;

    const intervalId = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - startedAtMsRef.current) / 1000);
      const nextRemaining = Math.max(0, quiz.durationSeconds - elapsed);
      setTimeRemaining(nextRemaining);
      if (nextRemaining <= 0) {
        window.clearInterval(intervalId);
        void submitQuiz('time_up');
      }
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [phase, quiz.durationSeconds, submitQuiz]);

  const handleStartQuiz = () => {
    const cleanedRoll = rollNumber.trim();
    const cleanedName = studentNameInput.trim();
    if (!cleanedName) {
      setFormError('Please enter your student name before starting.');
      return;
    }
    if (!cleanedRoll) {
      setFormError('Please enter your roll number before starting.');
      return;
    }

    try {
      window.localStorage.setItem(LAST_ROLL_STORAGE_KEY, cleanedRoll);
    } catch {
      // Ignore storage errors
    }

    setFormError(null);
    studentNameRef.current = cleanedName;
    rollNumberRef.current = cleanedRoll;
    hasSubmittedRef.current = false;
    attemptIdRef.current = generateAttemptId();
    startedAtMsRef.current = Date.now();
    answersRef.current = {};
    setSessionQuestions(buildShuffledQuestions(quiz));
    setAnswers({});
    setMarkedForReview({});
    setShowSubmitConfirm(false);
    setIsMobilePaletteOpen(true);
    setSubmittedAnswers({});
    setCurrentIndex(0);
    setTimeRemaining(quiz.durationSeconds);
    setSubmittedReason(null);
    setResultSummary(null);
    setSaveError(null);
    setAutoSyncedConfirmed(false);
    phaseRef.current = 'in_progress';
    setPhase('in_progress');
  };

  const handleSelectOption = (questionId: string, originalOptionIndex: number) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: originalOptionIndex,
    }));
  };

  const handleToggleReview = (questionId: string) => {
    setMarkedForReview((prev) => {
      const next = { ...prev };
      if (next[questionId]) {
        delete next[questionId];
      } else {
        next[questionId] = true;
      }
      return next;
    });
  };

  const handleRequestSubmit = () => {
    const hasUnanswered = activeQuestions.some(
      (q) => answersRef.current[q.id] === undefined,
    );
    if (hasUnanswered) {
      setShowSubmitConfirm(true);
      return;
    }
    void submitQuiz('manual');
  };

  const handleReviewSkipped = () => {
    const firstSkippedIdx = activeQuestions.findIndex(
      (q) => answers[q.id] === undefined,
    );
    setShowSubmitConfirm(false);
    if (firstSkippedIdx !== -1) {
      setCurrentIndex(firstSkippedIdx);
    }
  };

  useEffect(() => {
    if (!showSubmitConfirm) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowSubmitConfirm(false);
      }
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [showSubmitConfirm]);

  const handleRetrySave = async () => {
    if (!lastPayloadRef.current) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setSaveError(OFFLINE_SAVE_MESSAGE);
      return;
    }
    setIsRetryingSave(true);
    setSaveError(null);
    try {
      await withTimeout(saveAttemptToFirestore(lastPayloadRef.current), 12000);
      setAutoSyncedConfirmed(true);
    } catch {
      setSaveError(OFFLINE_SAVE_MESSAGE);
    } finally {
      setIsRetryingSave(false);
    }
  };

  // --- Phase 1: Instructions, Student Info & Warning ---
  if (phase === 'instructions') {
    return (
      <>
        <FallingQuizElements />
        <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-12 animate-fade-rise">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-2 px-3.5 py-2 -ml-3 rounded-xl text-[14.5px] font-semibold text-slate-800 hover:bg-white/90 hover:text-slate-950 active:scale-[0.98] mb-6 cursor-pointer whitespace-nowrap transition-all duration-200 ease-out"
          >
            <ArrowLeft className="w-4 h-4 text-[#172554]" aria-hidden="true" />
            Back to Assessment Library
          </button>

          <div className="royal-glass-warm border-2 border-slate-300 rounded-2xl overflow-hidden shadow-xl shadow-[#0B1120]/12">
            <div className="relative overflow-hidden bg-gradient-to-br from-[#0B1120] via-[#0F1A36] to-[#172554] border-b-2 border-[#D4AF37]/45 px-6 sm:px-9 py-8">
              <FallingQuizElements variant="banner" />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-16 -right-16 h-48 w-48 rounded-full bg-[#D4AF37]/16 blur-3xl"
              />
              <div className="relative z-10">
                <div className="font-['Poppins',sans-serif] flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12.5px] font-bold uppercase tracking-[0.1em] text-[#F5DEB3] mb-3">
                  <span>{quiz.subject}</span>
                </div>

                <h1 className="font-['Times_New_Roman',Times,serif] text-3xl sm:text-[38px] font-bold tracking-tight text-white mb-2.5 leading-tight">
                  {quiz.title}
                </h1>
                <p className="font-['Lora',Georgia,serif] text-[15.5px] font-normal text-slate-200 leading-relaxed">
                  {quiz.description}
                </p>
              </div>
            </div>

            <div className="p-6 sm:p-9 bg-[#FCF9F4]/95 backdrop-blur-md font-['Poppins',sans-serif]">
              <p className="text-[12.5px] font-bold uppercase tracking-[0.09em] text-slate-800 mb-3.5">
                Assessment Overview
              </p>

              {/* Scannable Metadata Cards */}
              <div className="grid grid-cols-3 gap-3 sm:gap-4 mb-7">
                <div className="bg-gradient-to-br from-[#FCF9F4] to-amber-50/90 border border-[#DECBA8] rounded-xl p-3.5 sm:p-4 text-center shadow-xs">
                  <p className="text-[11.5px] sm:text-[12px] font-bold uppercase tracking-[0.06em] text-amber-900 mb-1">
                    Duration
                  </p>
                  <p className="text-lg sm:text-xl font-extrabold font-numeric tabular-nums text-amber-950">
                    {formatDuration(quiz.durationSeconds)}
                  </p>
                </div>
                <div className="bg-gradient-to-br from-[#FCF9F4] to-blue-50/85 border border-[#DECBA8] rounded-xl p-3.5 sm:p-4 text-center shadow-xs">
                  <p className="text-[11.5px] sm:text-[12px] font-bold uppercase tracking-[0.06em] text-blue-800 mb-1">
                    Questions
                  </p>
                  <p className="text-lg sm:text-xl font-extrabold font-numeric tabular-nums text-blue-950">
                    {quiz.questions.length}
                  </p>
                </div>
                <div className="bg-gradient-to-br from-[#FCF9F4] to-emerald-50/85 border border-[#DECBA8] rounded-xl p-3.5 sm:p-4 text-center shadow-xs">
                  <p className="text-[11.5px] sm:text-[12px] font-bold uppercase tracking-[0.06em] text-emerald-800 mb-1">
                    Passing Score
                  </p>
                  <p className="text-lg sm:text-xl font-extrabold font-numeric tabular-nums text-emerald-950">
                    50%
                  </p>
                </div>
              </div>

              <p className="text-[13px] font-bold uppercase tracking-[0.08em] text-slate-800 mb-3.5">
                Candidate Details
              </p>

              {/* Student Name & Roll Number */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-6">
                <div>
                  <label
                    htmlFor="student-name-input"
                    className="block text-[13.5px] font-semibold text-slate-800 mb-1.5"
                  >
                    Candidate Name
                  </label>
                  <input
                    id="student-name-input"
                    type="text"
                    maxLength={120}
                    value={studentNameInput}
                    onChange={(e) => {
                      setStudentNameInput(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder="Enter your full name"
                    className="w-full px-4 py-3 text-[15px] font-medium rounded-xl bg-white/95 border border-slate-300 text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/45 focus:border-[#D4AF37] transition-all"
                  />
                </div>
                <div>
                  <label
                    htmlFor="roll-number-input"
                    className="block text-[13.5px] font-semibold text-slate-800 mb-1.5"
                  >
                    Roll Number
                  </label>
                  <input
                    id="roll-number-input"
                    type="text"
                    maxLength={40}
                    value={rollNumber}
                    onChange={(e) => {
                      setRollNumber(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder="e.g. CS-2026-042"
                    className="w-full px-4 py-3 text-[15px] font-numeric font-semibold rounded-xl bg-white/95 border border-slate-300 text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/45 focus:border-[#D4AF37] transition-all"
                  />
                </div>
              </div>

              {formError && (
                <p className="text-[13.5px] font-medium text-red-700 mb-5">{formError}</p>
              )}

              {/* Mandatory Anti-Cheat Warning */}
              <div
                role="alert"
                className="bg-gradient-to-br from-[#FFFBEB] to-[#FEF3C7]/70 border-2 border-[#F59E0B]/55 rounded-xl p-5 sm:p-6 mb-7 shadow-xs"
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-lg bg-[#D4AF37]/25 border border-[#D4AF37]/50 flex items-center justify-center shrink-0 mt-0.5">
                    <AlertTriangle
                      className="w-5 h-5 text-[#B45309]"
                      aria-hidden="true"
                    />
                  </div>
                  <div>
                    <h2 className="font-['Times_New_Roman',Times,serif] text-[18px] font-bold text-[#78350F] mb-1">
                      Assessment Guidelines
                    </h2>
                    <p className="font-['Lora',Georgia,serif] text-[15px] font-semibold text-[#78350F] leading-relaxed">
                      Do not minimize, switch tabs, or leave this page — doing so will automatically submit your assessment.
                    </p>
                    <p className="font-['Lora',Georgia,serif] text-[14px] font-normal text-[#92400E] leading-relaxed mt-2">
                      Questions and answer options are randomized for each attempt. Integrity monitoring uses the Page Visibility API and page lifecycle events.
                    </p>
                  </div>
                </div>
              </div>

              <label className="flex items-start gap-3 cursor-pointer mb-8 select-none">
                <input
                  type="checkbox"
                  checked={acknowledged}
                  onChange={(e) => setAcknowledged(e.target.checked)}
                  className="mt-1 h-4.5 w-4.5 rounded border-slate-300 accent-[#172554] focus:ring-[#D4AF37]"
                />
                <span className="font-['Lora',Georgia,serif] text-[14.5px] font-medium text-[#172033] leading-relaxed">
                  I understand that minimizing, switching tabs, or leaving this page will automatically submit my assessment.
                </span>
              </label>

              <div className="flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  disabled={!acknowledged}
                  onClick={handleStartQuiz}
                  className="royal-btn-gold inline-flex items-center gap-2 px-7 py-3 text-[15px] font-semibold rounded-xl transition-all duration-200 ease-out cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] focus-visible:ring-offset-2 focus-visible:ring-offset-white"
                >
                  Start Exam
                  <ArrowRight className="w-4.5 h-4.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onExit}
                  className="px-6 py-3 text-[15px] font-semibold text-[#172033] bg-white border border-slate-300 rounded-xl hover:bg-[#F5F7FB] hover:border-slate-400 active:scale-[0.98] transition-all duration-200 ease-out cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      </>
    );
  }

  // --- Phase 2: Post-Submission Result Card + Question-by-Question Review ---
  if (phase === 'submitting' || phase === 'submitted') {
    const reason = submittedReason ?? 'manual';
    const isAutoTab = reason === 'tab_switched_or_minimized';
    const isTimeUp = reason === 'time_up';
    const passed = resultSummary ? isPassingPercentage(resultSummary.percentage) : false;

    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8 animate-fade-rise">
        {/* Clean Result Scorecard (celebratory glow/elements strictly inside passed banner) */}
        <section className="royal-glass-warm rounded-2xl overflow-hidden">
          <div className="relative overflow-hidden bg-gradient-to-br from-[#0B1120] via-[#0F1A36] to-[#172554] border-b border-[#D4AF37]/30 px-6 sm:px-9 py-7">
            {passed && resultSummary && (
              <>
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-20 -right-16 h-60 w-60 rounded-full bg-[#D4AF37]/18 blur-3xl"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-20 -left-16 h-56 w-56 rounded-full bg-emerald-400/14 blur-3xl"
                />
                <FallingQuizElements variant="celebration" />
              </>
            )}
            <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3.5">
                {reason === 'manual' && (
                  <CheckCircle2 className="w-6.5 h-6.5 text-[#D4AF37] shrink-0 mt-0.5" aria-hidden="true" />
                )}
                {isAutoTab && (
                  <AlertTriangle className="w-6.5 h-6.5 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                {isTimeUp && (
                  <Clock className="w-6.5 h-6.5 text-[#F5DEB3] shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <div>
                  <h1 className="font-['Times_New_Roman',Times,serif] text-2xl sm:text-[34px] font-bold tracking-tight text-white">
                    {phase === 'submitting'
                      ? 'Submitting Assessment...'
                      : isAutoTab
                        ? 'Assessment Automatically Submitted'
                        : isTimeUp
                          ? 'Time Expired — Assessment Submitted'
                          : 'Assessment Submitted'}
                  </h1>
                  <p className="font-['Lora',Georgia,serif] text-[15.5px] font-normal text-slate-200 mt-1">
                    {quiz.title} · {quiz.subject}
                  </p>
                </div>
              </div>

              {resultSummary && (
                passed ? (
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[14px] font-semibold rounded-lg border bg-emerald-500/20 border-emerald-400/50 text-emerald-200 whitespace-nowrap">
                    <CheckCircle2 className="w-4.5 h-4.5" aria-hidden="true" />
                    Pass
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[14px] font-semibold rounded-lg border bg-red-500/20 border-red-400/50 text-red-200 whitespace-nowrap">
                    <XCircle className="w-4.5 h-4.5" aria-hidden="true" />
                    Fail
                  </span>
                )
              )}
            </div>
          </div>

          <div className="p-6 sm:p-9 bg-[#FCF9F4]/95 backdrop-blur-md">
            {saveError && (
              <div
                role="alert"
                className="bg-amber-50 border border-amber-300 rounded-xl p-4 sm:p-5 mb-6"
              >
                <div className="flex items-start gap-3 mb-3">
                  <WifiOff
                    className="w-5 h-5 text-amber-700 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <p className="text-[14.5px] font-medium text-amber-950 leading-relaxed">
                    {saveError}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isRetryingSave}
                  onClick={handleRetrySave}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-[13.5px] font-semibold text-amber-950 bg-white border border-amber-400 rounded-lg hover:bg-amber-100 active:scale-[0.98] transition-all duration-200 ease-out cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className="w-4 h-4 text-amber-700" aria-hidden="true" />
                  {isRetryingSave ? 'Retrying...' : 'Retry Now'}
                </button>
              </div>
            )}

            {!saveError && autoSyncedConfirmed && (
              <div
                role="status"
                className="bg-emerald-50 border border-emerald-300 rounded-xl p-4 sm:p-4.5 mb-6 flex items-center gap-2.5 text-[14.5px] font-medium text-emerald-900"
              >
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" aria-hidden="true" />
                <span>Connection restored — your saved attempt has been synced successfully.</span>
              </div>
            )}

            {/* Student & Score Summary Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-5 pb-6 border-b border-slate-200/80">
              <div className="col-span-2 sm:col-span-1">
                <p className="font-['Poppins',sans-serif] text-[11.5px] font-bold uppercase tracking-[0.06em] text-slate-700 mb-1">Candidate Name</p>
                <p className="font-['Times_New_Roman',Times,serif] text-[18px] font-bold text-slate-950 break-words">
                  {resultSummary?.studentName || defaultName}
                </p>
              </div>
              <div>
                <p className="text-[12.5px] font-bold uppercase tracking-[0.05em] text-slate-700 mb-1">Roll Number</p>
                <p className="text-[16px] font-numeric font-bold text-slate-950">
                  {resultSummary?.rollNumber || 'N/A'}
                </p>
              </div>
              <div>
                <p className="text-[12.5px] font-bold uppercase tracking-[0.05em] text-slate-700 mb-1">Score</p>
                <p className="text-[32px] font-numeric font-extrabold text-slate-950 leading-none">
                  {resultSummary
                    ? `${resultSummary.score}/${resultSummary.totalQuestions}`
                    : '—'}
                </p>
              </div>
              <div>
                <p className="text-[12.5px] font-bold uppercase tracking-[0.05em] text-slate-700 mb-1">Percentage</p>
                <p
                  className={`text-[32px] font-numeric font-extrabold leading-none ${
                    passed ? 'text-[#059669]' : 'text-[#E11D48]'
                  }`}
                >
                  {resultSummary ? `${resultSummary.percentage}%` : '—'}
                </p>
              </div>
              <div>
                <p className="text-[12.5px] font-bold uppercase tracking-[0.05em] text-slate-700 mb-1.5">Status</p>
                <SubmissionStatus reason={reason} showCode={false} />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-6">
              <p className="text-[14px] font-semibold text-slate-700 font-numeric">
                Time taken:{' '}
                <span className="text-slate-950 font-bold">
                  {resultSummary ? formatDuration(resultSummary.timeSpentSeconds) : '—'}
                </span>{' '}
                / {formatDuration(quiz.durationSeconds)} · Pass mark: 50%
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onViewMyAttempts}
                  className="royal-btn-gold px-5.5 py-2.5 text-[14.5px] font-semibold rounded-xl transition-all duration-200 ease-out cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] focus-visible:ring-offset-2 focus-visible:ring-offset-white"
                >
                  View Assessment History
                </button>
                <button
                  type="button"
                  onClick={onExit}
                  className="px-5.5 py-2.5 text-[14.5px] font-semibold text-[#172033] bg-white border border-slate-300 rounded-xl hover:bg-[#F5F7FB] hover:border-slate-400 active:scale-[0.98] transition-all duration-200 ease-out cursor-pointer whitespace-nowrap"
                >
                  Back to Assessment Library
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Detailed Question-by-Question Review */}
        <QuestionReview questions={quiz.questions} answers={submittedAnswers} />
      </div>
    );
  }

  // --- Phase 3: Active Quiz ---
  const currentQuestion = activeQuestions[currentIndex];
  const isCurrentMarked = Boolean(markedForReview[currentQuestion.id]);
  const answeredCount = activeQuestions.filter((q) => answers[q.id] !== undefined).length;
  const skippedCount = activeQuestions.length - answeredCount;
  const reviewCount = activeQuestions.filter((q) => Boolean(markedForReview[q.id])).length;
  const isWarning = timeRemaining <= 180 && timeRemaining > 60;
  const isCritical = timeRemaining <= 60;

  const renderPaletteGrid = () => (
    <>
      <div className="font-['Poppins',sans-serif] flex flex-wrap items-center justify-center gap-2 mb-4">
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-100 border border-emerald-400 text-emerald-900 text-sm md:text-base font-bold tabular-nums shadow-xs">
          Answered: {answeredCount}
        </span>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-200/80 border border-slate-400 text-slate-800 text-sm md:text-base font-bold tabular-nums shadow-xs">
          Skipped: {skippedCount}
        </span>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-100 border border-amber-400 text-amber-900 text-sm md:text-base font-bold tabular-nums shadow-xs">
          Review: {reviewCount}
        </span>
      </div>

      <div className="grid grid-cols-5 sm:grid-cols-7 lg:grid-cols-5 gap-2.5 mb-5 max-h-72 overflow-y-auto p-1.5 -m-1.5 justify-items-center">
        {activeQuestions.map((q, idx) => {
          const isCurrent = idx === currentIndex;
          const isAnswered = answers[q.id] !== undefined;
          const isReview = Boolean(markedForReview[q.id]);

          let stateLabel = 'unanswered';
          let stateClasses =
            'border-slate-300 bg-slate-100 text-slate-800 shadow-xs hover:bg-blue-50 hover:border-blue-400 hover:text-blue-950';

          if (isReview) {
            stateLabel = isAnswered
              ? 'answered and marked for review'
              : 'marked for review';
            stateClasses =
              'border-amber-600 bg-amber-400 text-slate-950 shadow-sm shadow-amber-300/60 hover:bg-amber-300';
          } else if (isAnswered) {
            stateLabel = 'answered';
            stateClasses =
              'border-emerald-700 bg-emerald-600 text-white shadow-sm shadow-emerald-300/60 hover:bg-emerald-700';
          }

          if (isCurrent) {
            stateClasses =
              'border-[#D4AF37] bg-[#172554] text-[#F5DEB3] ring-2 ring-[#D4AF37] ring-offset-2 ring-offset-slate-50 shadow-md shadow-[#0B1120]/30 scale-[1.03]';
          }

          return (
            <button
              key={q.id}
              type="button"
              onClick={() => setCurrentIndex(idx)}
              aria-current={isCurrent ? 'step' : undefined}
              aria-label={`Question ${idx + 1}, ${stateLabel}`}
              className={`w-11 h-11 md:w-12 md:h-12 rounded-xl border-2 text-base md:text-lg font-extrabold tabular-nums flex items-center justify-center transition-all duration-200 ease-out active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${stateClasses}`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-2.5 text-[13px] font-bold text-slate-700 border-t-2 border-slate-200/90 pt-4">
        <span className="inline-flex items-center gap-2">
          <span className="w-3.5 h-3.5 rounded-sm bg-[#172554] border-2 border-[#D4AF37] shrink-0" aria-hidden="true" />
          Current
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-3.5 h-3.5 rounded-sm bg-emerald-600 border border-emerald-700 shrink-0" aria-hidden="true" />
          Answered
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-3.5 h-3.5 rounded-sm bg-amber-400 border border-amber-600 shrink-0" aria-hidden="true" />
          Review
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-3.5 h-3.5 rounded-sm bg-slate-100 border-2 border-slate-300 shrink-0" aria-hidden="true" />
          Unanswered
        </span>
      </div>
    </>
  );

  const progressPct = activeQuestions.length
    ? Math.round((answeredCount / activeQuestions.length) * 100)
    : 0;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 animate-fade-rise">
      {/* Live Non-Blocking Offline Warning Banner */}
      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="mb-4 flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-amber-50/95 border border-amber-300 text-amber-950 text-[14px] font-medium shadow-xs"
        >
          <WifiOff className="w-4.5 h-4.5 text-amber-700 shrink-0" aria-hidden="true" />
          <span>Offline mode — answers are being saved locally</span>
        </div>
      )}

      {/* Top Assessment Header */}
      <div className="bg-gradient-to-br from-[#0B1120] via-[#0F1A36] to-[#172554] border border-[#D4AF37]/30 rounded-2xl px-6 sm:px-8 py-5 mb-6 shadow-lg shadow-[#0B1120]/15 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="font-['Poppins',sans-serif] flex flex-wrap items-center gap-2 text-[12.5px] font-semibold text-slate-200 mb-1">
            <span className="text-[#F5DEB3]">{quiz.subject}</span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span className="font-numeric text-white">{rollNumber}</span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span className="font-numeric tabular-nums">
              Question {currentIndex + 1} of {activeQuestions.length}
            </span>
          </div>
          <h1 className="font-['Times_New_Roman',Times,serif] text-2xl sm:text-[28px] font-bold tracking-tight text-white truncate">
            {quiz.title}
          </h1>
          <div className="mt-3 max-w-md h-1.5 rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#D4AF37] to-[#F5DEB3] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div
          role="timer"
          aria-live="polite"
          className={`flex items-center gap-3 px-5 py-2.5 border rounded-xl transition-all duration-300 ease-out shrink-0 ${
            isCritical
              ? 'bg-red-600 border-red-300 text-white shadow-lg shadow-red-900/40 animate-pulse'
              : isWarning
                ? 'bg-amber-400/20 border-amber-400 text-amber-100 shadow-md shadow-amber-900/25'
                : 'bg-white/8 border-[#D4AF37]/40 text-white'
          }`}
        >
          {isCritical ? (
            <AlertTriangle
              className="w-5 h-5 shrink-0 text-amber-200"
              aria-hidden="true"
            />
          ) : (
            <Clock
              className={`w-5 h-5 shrink-0 transition-colors duration-300 ${
                isWarning ? 'text-amber-300' : 'text-[#D4AF37]'
              }`}
              aria-hidden="true"
            />
          )}
          <div className="flex items-baseline gap-2.5 font-['Poppins',sans-serif]">
            <span
              className={`text-[12.5px] font-bold whitespace-nowrap ${
                isCritical
                  ? 'text-white'
                  : isWarning
                    ? 'text-amber-200'
                    : 'text-[#F5DEB3]'
              }`}
            >
              {isCritical ? 'Final Minute' : isWarning ? 'Time Low' : 'Time Left'}
            </span>
            <span className="text-2xl sm:text-[26px] font-numeric font-extrabold leading-none tabular-nums">
              {formatDuration(timeRemaining)}
            </span>
          </div>
        </div>
      </div>

      {/* Mobile Question Navigator (expanded by default) */}
      <div className="lg:hidden royal-glass border-2 border-slate-300 rounded-2xl mb-6 overflow-hidden shadow-md shadow-[#0B1120]/10">
        <button
          type="button"
          onClick={() => setIsMobilePaletteOpen((open) => !open)}
          aria-expanded={isMobilePaletteOpen}
          className={`w-full p-4 md:p-5 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors duration-200 ${
            isMobilePaletteOpen ? 'bg-blue-50/75' : 'hover:bg-blue-50/60'
          }`}
        >
          <div className="min-w-0">
            <p className="text-lg font-extrabold text-slate-900 leading-tight">
              Question Navigator
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-2">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-emerald-100 border border-emerald-400 text-emerald-900 text-sm font-bold tabular-nums">
                Ans: {answeredCount}
              </span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-slate-200/80 border border-slate-400 text-slate-800 text-sm font-bold tabular-nums">
                Skip: {skippedCount}
              </span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-amber-100 border border-amber-400 text-amber-900 text-sm font-bold tabular-nums">
                Rev: {reviewCount}
              </span>
            </div>
          </div>
          <span className="w-10 h-10 rounded-xl bg-white/90 border-2 border-slate-300 flex items-center justify-center shrink-0 text-[#172554] shadow-xs">
            {isMobilePaletteOpen ? (
              <ChevronUp className="w-6 h-6" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-6 h-6" aria-hidden="true" />
            )}
          </span>
        </button>
        {isMobilePaletteOpen && (
          <div className="p-4 md:p-5 border-t-2 border-slate-200">
            {renderPaletteGrid()}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_356px] gap-6 items-start">
        {/* Active MCQ Card */}
        <section className="relative overflow-hidden bg-[#FCF9F4]/95 backdrop-blur-md border border-[#DECBA8] rounded-2xl p-6 sm:p-10 shadow-xl shadow-[#0B1120]/10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-0 right-0 h-[4px] bg-gradient-to-r from-[#1D4ED8] via-[#2563EB] to-[#D4AF37]"
          />
          <div className="flex flex-wrap items-center justify-between gap-2.5 mb-5 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center px-3 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-[13px] font-numeric font-bold tracking-[0.02em] text-indigo-800">
                Question {String(currentIndex + 1).padStart(2, '0')} of {activeQuestions.length}
              </span>
              <span className="inline-flex items-center px-3 py-1 rounded-lg bg-sky-50 border border-sky-200 text-[12.5px] font-bold text-sky-800">
                {quiz.subject}
              </span>
              <span className="inline-flex items-center px-3 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[12.5px] font-numeric font-bold text-emerald-800">
                1 Mark
              </span>
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-amber-50 border border-amber-200 text-[12.5px] font-numeric font-bold text-amber-900">
                <Clock className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                {formatDuration(quiz.durationSeconds)}
              </span>
            </div>
            {isCurrentMarked && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 text-[13px] font-bold rounded-lg bg-amber-100 border border-amber-300 text-amber-900">
                <Flag className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
                Marked for Review
              </span>
            )}
          </div>

          <h2 className="font-['Lora',Georgia,serif] text-xl md:text-[22px] font-semibold text-slate-900 leading-relaxed tracking-normal mb-8">
            {toTitleCase(currentQuestion.prompt)}
          </h2>

          <div
            className="font-['Poppins',sans-serif] space-y-3.5"
            role="radiogroup"
            aria-label={toTitleCase(currentQuestion.prompt)}
          >
            {currentQuestion.options.map((opt, displayIdx) => {
              const selected = answers[currentQuestion.id] === opt.originalIndex;
              const letter = String.fromCharCode(65 + displayIdx);
              const theme = OPTION_THEME_STYLES[displayIdx] ?? OPTION_THEME_STYLES[0];

              return (
                <button
                  key={`${currentQuestion.id}_${opt.originalIndex}`}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => handleSelectOption(currentQuestion.id, opt.originalIndex)}
                  className={`group w-full text-left flex items-center gap-4 px-5 py-4 min-h-[58px] rounded-xl border font-medium transition-all duration-300 ease-out active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 ${theme.focusRing} focus-visible:ring-offset-2 focus-visible:ring-offset-white ${
                    selected ? theme.selectedContainer : theme.idleContainer
                  }`}
                >
                  <span
                    className={`w-9 h-9 rounded-lg border text-[13.5px] font-bold flex items-center justify-center shrink-0 transition-all duration-300 ease-out ${
                      selected ? theme.selectedBadge : theme.idleBadge
                    }`}
                  >
                    {letter}
                  </span>
                  <span className="text-[15.5px] sm:text-[16px] leading-snug">
                    {toTitleCase(opt.text)}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 mt-9 pt-6">
            <button
              type="button"
              disabled={currentIndex === 0}
              onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-[14.5px] font-semibold text-[#172033] bg-white/90 border border-slate-300 rounded-xl hover:bg-blue-50/70 hover:border-blue-300 active:scale-[0.98] transition-all duration-200 ease-out cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Previous
            </button>

            <button
              type="button"
              onClick={() => handleToggleReview(currentQuestion.id)}
              aria-pressed={isCurrentMarked}
              className={`inline-flex items-center gap-2 px-4.5 py-2.5 text-[14.5px] font-semibold rounded-xl border transition-all duration-200 ease-out active:scale-[0.98] cursor-pointer whitespace-nowrap ${
                isCurrentMarked
                  ? 'bg-[#F5DEB3]/75 border-[#D4AF37] text-[#7A5E12] hover:bg-[#F5DEB3]/95'
                  : 'bg-white/90 border-slate-300 text-[#172033] hover:bg-amber-50 hover:border-[#D4AF37] hover:text-[#7A5E12]'
              }`}
            >
              <Flag className="w-4 h-4" aria-hidden="true" />
              {isCurrentMarked ? 'Marked for Review' : 'Skip / Mark for Review'}
            </button>

            {currentIndex < activeQuestions.length - 1 ? (
              <button
                type="button"
                onClick={() =>
                  setCurrentIndex((i) => Math.min(activeQuestions.length - 1, i + 1))
                }
                className="royal-btn-navy inline-flex items-center gap-2 px-6 py-2.5 text-[14.5px] font-semibold rounded-xl transition-all duration-200 ease-out cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] focus-visible:ring-offset-2 focus-visible:ring-offset-white"
              >
                Next
                <ArrowRight className="w-4 h-4 text-[#D4AF37]" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleRequestSubmit}
                className="royal-btn-gold px-6 py-2.5 text-[14.5px] font-semibold rounded-xl transition-all duration-200 ease-out cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] focus-visible:ring-offset-2 focus-visible:ring-offset-white"
              >
                Submit Assessment
              </button>
            )}
          </div>
        </section>

        {/* Desktop side Question Navigation Palette */}
        <aside className="hidden lg:block royal-glass border-2 border-slate-300 rounded-2xl p-4 md:p-5 sticky top-22 shadow-md shadow-[#0B1120]/10 font-['Poppins',sans-serif]">
          <p className="font-['Poppins',sans-serif] text-lg font-extrabold text-slate-900 mb-3.5">
            Question Navigator
          </p>

          {renderPaletteGrid()}

          <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-xl p-3.5 mt-4 mb-5">
            <p className="text-[13px] font-normal text-[#92400E] leading-relaxed flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Switching tabs, minimizing, or leaving this page submits your assessment automatically.
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={handleRequestSubmit}
            className="royal-btn-gold w-full px-5 py-3 text-[15px] font-semibold rounded-xl transition-all duration-200 ease-out cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] focus-visible:ring-offset-2 focus-visible:ring-offset-white"
          >
            Submit Assessment
          </button>
        </aside>
      </div>

      {/* Mobile bottom submit bar */}
      <div className="lg:hidden mt-5">
        <button
          type="button"
          onClick={handleRequestSubmit}
          className="royal-btn-gold w-full px-5 py-3.5 text-[15px] font-semibold rounded-xl transition-all duration-200 ease-out cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F5F7FB]"
        >
          Submit Assessment ({answeredCount}/{activeQuestions.length} answered)
        </button>
      </div>

      {/* Unanswered Questions Confirmation Popup */}
      {showSubmitConfirm && (
        <div
          className="fixed inset-0 z-50 bg-[#0B1120]/65 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="submit-confirm-title"
          onClick={() => setShowSubmitConfirm(false)}
        >
          <div
            className="bg-slate-50/95 backdrop-blur-md border border-slate-300 rounded-2xl max-w-md w-full p-6 sm:p-7 shadow-2xl shadow-[#0B1120]/25 animate-modal-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 mb-3.5">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 shrink-0">
                  <AlertTriangle className="w-5 h-5" aria-hidden="true" />
                </div>
                <h2
                  id="submit-confirm-title"
                  className="text-[18.5px] font-extrabold tracking-tight text-slate-950 pt-1.5"
                >
                  Submit with unanswered questions?
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowSubmitConfirm(false)}
                aria-label="Close confirmation dialog"
                className="p-1.5 text-slate-600 hover:text-slate-950 hover:bg-slate-200/70 active:scale-95 rounded-lg transition-all duration-200 ease-out cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <p className="text-[14.5px] font-medium text-slate-700 leading-relaxed mb-4">
              You have{' '}
              <span className="font-bold text-slate-950 tabular-nums">
                {skippedCount} unanswered question{skippedCount === 1 ? '' : 's'}
              </span>
              . Are you sure you want to submit?
            </p>

            <div className="bg-[#F5F7FB] border border-slate-200 rounded-xl px-4 py-3 text-[13.5px] font-numeric font-medium text-[#172033] mb-6 text-center">
              Answered: {answeredCount} | Skipped: {skippedCount} | Review: {reviewCount}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={handleReviewSkipped}
                className="px-4.5 py-2.5 text-[14px] font-semibold text-[#172033] bg-white border border-slate-300 rounded-xl hover:bg-[#F5F7FB] active:scale-[0.98] transition-all duration-200 ease-out cursor-pointer whitespace-nowrap"
              >
                Review Skipped
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSubmitConfirm(false);
                  void submitQuiz('manual');
                }}
                className="royal-btn-gold px-5 py-2.5 text-[14px] font-semibold rounded-xl transition-all duration-200 ease-out cursor-pointer whitespace-nowrap"
              >
                Submit Assessment
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
