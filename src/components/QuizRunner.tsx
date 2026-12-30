import { useCallback, useEffect, useRef, useState } from 'react';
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
  X,
  XCircle,
} from 'lucide-react';
import {
  calculateScore,
  generateAttemptId,
  saveAttemptToFirestore,
} from '../services/quizService';
import type { Quiz, SubmittedReason } from '../types';
import { formatDuration, isPassingPercentage } from '../utils/format';
import { savePendingSubmission } from '../utils/submissionBackup';
import { QuestionReview } from './QuestionReview';
import { SubmissionStatus } from './SubmissionStatus';

interface QuizRunnerProps {
  quiz: Quiz;
  user: User;
  onExit: () => void;
  onViewMyAttempts: () => void;
}

type RunnerPhase = 'instructions' | 'in_progress' | 'submitting' | 'submitted';

const LAST_ROLL_STORAGE_KEY = 'proctorquiz_last_roll_number';

export function QuizRunner({
  quiz,
  user,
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

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [markedForReview, setMarkedForReview] = useState<Record<string, boolean>>({});
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [isMobilePaletteOpen, setIsMobilePaletteOpen] = useState(false);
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

      // Synchronously back up the attempt so pagehide/close/refresh can flush if aborted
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

      try {
        await saveAttemptToFirestore(payload);
        phaseRef.current = 'submitted';
        setPhase('submitted');
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Unable to save your attempt right now.';
        setSaveError(message);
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
    setAnswers({});
    setMarkedForReview({});
    setShowSubmitConfirm(false);
    setIsMobilePaletteOpen(false);
    setSubmittedAnswers({});
    setCurrentIndex(0);
    setTimeRemaining(quiz.durationSeconds);
    setSubmittedReason(null);
    setResultSummary(null);
    setSaveError(null);
    phaseRef.current = 'in_progress';
    setPhase('in_progress');
  };

  const handleSelectOption = (questionId: string, optionIndex: number) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: optionIndex,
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
    const hasUnanswered = quiz.questions.some(
      (q) => answersRef.current[q.id] === undefined,
    );
    if (hasUnanswered) {
      setShowSubmitConfirm(true);
      return;
    }
    void submitQuiz('manual');
  };

  const handleReviewSkipped = () => {
    const firstSkippedIdx = quiz.questions.findIndex(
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
    setIsRetryingSave(true);
    setSaveError(null);
    try {
      await saveAttemptToFirestore(lastPayloadRef.current);
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : 'Unable to save your attempt right now.',
      );
    } finally {
      setIsRetryingSave(false);
    }
  };

  // --- Phase 1: Instructions, Student Info & Warning ---
  if (phase === 'instructions') {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 mb-6 cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to assessments
        </button>

        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 mb-3">
            <span>{quiz.subject}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{quiz.questions.length} questions</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {formatDuration(quiz.durationSeconds)} time limit
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mb-3">
            {quiz.title}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed mb-6">
            {quiz.description}
          </p>

          {/* Student Name & Roll Number */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
            <div>
              <label
                htmlFor="student-name-input"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Student Name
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
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label
                htmlFor="roll-number-input"
                className="block text-xs font-medium text-slate-700 mb-1.5"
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
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          {formError && (
            <p className="text-xs font-medium text-red-700 mb-5">{formError}</p>
          )}

          {/* Mandatory Anti-Cheat Warning */}
          <div
            role="alert"
            className="bg-amber-50 border border-amber-200 rounded-lg p-4 sm:p-5 mb-6"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle
                className="w-5 h-5 text-amber-700 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <h2 className="text-sm font-semibold text-amber-950 mb-1">
                  Important assessment rule
                </h2>
                <p className="text-sm font-medium text-amber-900 leading-relaxed">
                  Do not minimize, switch tabs, or leave this page — doing so will automatically submit your quiz.
                </p>
                <p className="text-xs text-amber-800/90 leading-relaxed mt-2">
                  Browser side panels remain usable while this page stays visible. Auto-submit is monitored exclusively with the Page Visibility API and page lifecycle events (close or refresh).
                </p>
              </div>
            </div>
          </div>

          <label className="flex items-start gap-3 cursor-pointer mb-6 select-none">
            <input
              type="checkbox"
              checked={acknowledged}
              onChange={(e) => setAcknowledged(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
            />
            <span className="text-sm text-slate-700 leading-snug">
              I understand that minimizing, switching tabs, or leaving this page will automatically submit my attempt.
            </span>
          </label>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={!acknowledged}
              onClick={handleStartQuiz}
              className="px-5 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              Start Quiz
            </button>
            <button
              type="button"
              onClick={onExit}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- Phase 2: Post-Submission Result Card + Question-by-Question Review ---
  if (phase === 'submitting' || phase === 'submitted') {
    const reason = submittedReason ?? 'manual';
    const isAutoTab = reason === 'tab_switched_or_minimized';
    const isTimeUp = reason === 'time_up';
    const passed = resultSummary ? isPassingPercentage(resultSummary.percentage) : false;

    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
        {/* Clean Result Scorecard */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-slate-200">
            <div className="flex items-start gap-3">
              {reason === 'manual' && (
                <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              {isAutoTab && (
                <AlertTriangle className="w-6 h-6 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              {isTimeUp && (
                <Clock className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                  {phase === 'submitting'
                    ? 'Submitting assessment...'
                    : isAutoTab
                      ? 'Quiz automatically submitted'
                      : isTimeUp
                        ? 'Time expired — quiz submitted'
                        : 'Quiz submitted'}
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  {quiz.title} · {quiz.subject}
                </p>
              </div>
            </div>

            {resultSummary && (
              passed ? (
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-sm font-semibold rounded-md border bg-emerald-50 border-emerald-200 text-emerald-800 whitespace-nowrap">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  Pass
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-sm font-semibold rounded-md border bg-red-50 border-red-200 text-red-800 whitespace-nowrap">
                  <XCircle className="w-4 h-4" aria-hidden="true" />
                  Fail
                </span>
              )
            )}
          </div>

          {saveError && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 mt-5">
              <p className="text-sm font-medium text-red-800 mb-2">
                Could not confirm save to Firestore. A local backup was kept and will retry automatically.
              </p>
              <button
                type="button"
                disabled={isRetryingSave}
                onClick={handleRetrySave}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-800 bg-white border border-red-200 rounded-md hover:bg-red-100 transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                {isRetryingSave ? 'Retrying...' : 'Retry save'}
              </button>
            </div>
          )}

          {/* Student & Score Summary Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-5 py-6 border-b border-slate-200">
            <div className="col-span-2 sm:col-span-1">
              <p className="text-xs text-slate-500 mb-1">Student Name</p>
              <p className="text-sm font-semibold text-slate-900 break-words">
                {resultSummary?.studentName || defaultName}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 mb-1">Roll Number</p>
              <p className="text-sm font-semibold font-mono text-slate-900">
                {resultSummary?.rollNumber || 'N/A'}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 mb-1">Score</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                {resultSummary
                  ? `${resultSummary.score}/${resultSummary.totalQuestions}`
                  : '—'}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 mb-1">Percentage</p>
              <p
                className={`text-2xl font-bold font-mono tabular-nums ${
                  passed ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {resultSummary ? `${resultSummary.percentage}%` : '—'}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 mb-1.5">Status</p>
              <SubmissionStatus reason={reason} showCode />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-5">
            <p className="text-xs text-slate-500 font-mono tabular-nums">
              Time taken:{' '}
              {resultSummary ? formatDuration(resultSummary.timeSpentSeconds) : '—'} /{' '}
              {formatDuration(quiz.durationSeconds)} · Pass mark: 50%
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onViewMyAttempts}
                className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                View My Attempts
              </button>
              <button
                type="button"
                onClick={onExit}
                className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                Back to Assessments
              </button>
            </div>
          </div>
        </section>

        {/* Detailed Question-by-Question Review */}
        <QuestionReview questions={quiz.questions} answers={submittedAnswers} />
      </div>
    );
  }

  // --- Phase 3: Active Quiz ---
  const currentQuestion = quiz.questions[currentIndex];
  const isCurrentMarked = Boolean(markedForReview[currentQuestion.id]);
  const answeredCount = quiz.questions.filter((q) => answers[q.id] !== undefined).length;
  const skippedCount = quiz.questions.length - answeredCount;
  const reviewCount = quiz.questions.filter((q) => Boolean(markedForReview[q.id])).length;
  const isUrgent = timeRemaining <= 60;
  const isCritical = timeRemaining <= 20;

  const renderPaletteGrid = (onJump?: () => void) => (
    <>
      <div className="text-xs font-mono tabular-nums text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 mb-3.5 text-center">
        Answered: <span className="font-semibold text-emerald-700">{answeredCount}</span>
        <span className="mx-1.5 text-slate-300" aria-hidden="true">|</span>
        Skipped: <span className="font-semibold text-slate-800">{skippedCount}</span>
        <span className="mx-1.5 text-slate-300" aria-hidden="true">|</span>
        Review: <span className="font-semibold text-amber-700">{reviewCount}</span>
      </div>

      <div className="grid grid-cols-5 sm:grid-cols-8 lg:grid-cols-5 gap-2 mb-4 max-h-56 overflow-y-auto p-1 -m-1">
        {quiz.questions.map((q, idx) => {
          const isCurrent = idx === currentIndex;
          const isAnswered = answers[q.id] !== undefined;
          const isReview = Boolean(markedForReview[q.id]);

          let stateClasses =
            'border-slate-200 bg-white text-slate-700 hover:bg-slate-50';
          let stateLabel = 'unanswered';

          if (isReview) {
            stateClasses =
              'border-amber-400 bg-amber-100 text-amber-950 hover:bg-amber-200/70';
            stateLabel = isAnswered
              ? 'answered and marked for review'
              : 'marked for review';
          } else if (isAnswered) {
            stateClasses =
              'border-emerald-400 bg-emerald-100 text-emerald-900 hover:bg-emerald-200/70';
            stateLabel = 'answered';
          }

          const currentRing = isCurrent
            ? 'ring-2 ring-blue-600 ring-offset-1 border-blue-600 font-semibold'
            : '';

          return (
            <button
              key={q.id}
              type="button"
              onClick={() => {
                setCurrentIndex(idx);
                if (onJump) onJump();
              }}
              aria-current={isCurrent ? 'step' : undefined}
              aria-label={`Question ${idx + 1}, ${stateLabel}`}
              className={`h-9 rounded-md text-xs font-mono font-medium transition-colors cursor-pointer border ${stateClasses} ${currentRing}`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px] text-slate-600 border-t border-slate-100 pt-3">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-emerald-200 border border-emerald-500 shrink-0" aria-hidden="true" />
          Answered
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-amber-200 border border-amber-500 shrink-0" aria-hidden="true" />
          Review
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-white border border-slate-300 shrink-0" aria-hidden="true" />
          Unanswered
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-white border-2 border-blue-600 shrink-0" aria-hidden="true" />
          Current
        </span>
      </div>
    </>
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 mb-6 border-b border-slate-200">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
            <span>{quiz.subject}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-slate-700">{rollNumber}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              Question {currentIndex + 1} of {quiz.questions.length}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 truncate">
            {quiz.title}
          </h1>
        </div>

        <div
          className={`flex items-center gap-2.5 px-4 py-2 border rounded-lg ${
            isCritical
              ? 'bg-red-50 border-red-200 text-red-800'
              : isUrgent
                ? 'bg-amber-50 border-amber-200 text-amber-800'
                : 'bg-white border-slate-200 text-slate-900'
          }`}
        >
          <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
          <div className="flex items-baseline gap-2">
            <span className="text-xs font-medium whitespace-nowrap">
              {isCritical ? 'Almost up' : 'Time left'}
            </span>
            <span className="text-lg font-semibold font-mono tabular-nums">
              {formatDuration(timeRemaining)}
            </span>
          </div>
        </div>
      </div>

      {/* Mobile collapsible Question Navigator */}
      <div className="lg:hidden bg-white border border-slate-200 rounded-xl mb-5 overflow-hidden">
        <button
          type="button"
          onClick={() => setIsMobilePaletteOpen((open) => !open)}
          aria-expanded={isMobilePaletteOpen}
          className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-slate-50 transition-colors"
        >
          <div>
            <p className="text-xs font-semibold text-slate-900">
              Question Navigator
            </p>
            <p className="text-[11px] font-mono tabular-nums text-slate-600 mt-0.5">
              Answered: {answeredCount} | Skipped: {skippedCount} | Review: {reviewCount}
            </p>
          </div>
          {isMobilePaletteOpen ? (
            <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
          )}
        </button>
        {isMobilePaletteOpen && (
          <div className="px-4 pb-4 pt-2 border-t border-slate-100">
            {renderPaletteGrid(() => setIsMobilePaletteOpen(false))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-6 items-start">
        <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <p className="text-xs font-medium text-slate-500 tabular-nums">
              Question {String(currentIndex + 1).padStart(2, '0')}
            </p>
            {isCurrentMarked && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-md bg-amber-50 border border-amber-300 text-amber-900">
                <Flag className="w-3 h-3" aria-hidden="true" />
                Marked for Review
              </span>
            )}
          </div>
          <h2 className="text-lg sm:text-xl font-semibold text-slate-900 leading-snug mb-6">
            {currentQuestion.prompt}
          </h2>

          <div className="space-y-3" role="radiogroup" aria-label={currentQuestion.prompt}>
            {currentQuestion.options.map((option, optIdx) => {
              const selected = answers[currentQuestion.id] === optIdx;
              const letter = String.fromCharCode(65 + optIdx);
              return (
                <button
                  key={`${currentQuestion.id}_${optIdx}`}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => handleSelectOption(currentQuestion.id, optIdx)}
                  className={`w-full text-left flex items-center gap-3.5 px-4 py-3.5 min-h-[48px] rounded-lg border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    selected
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50 hover:border-slate-300'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-md text-xs font-mono font-semibold flex items-center justify-center shrink-0 ${
                      selected
                        ? 'bg-white/15 text-white'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {letter}
                  </span>
                  <span className="text-sm sm:text-[15px] leading-snug">{option}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 mt-8 pt-5">
            <button
              type="button"
              disabled={currentIndex === 0}
              onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Previous
            </button>

            <button
              type="button"
              onClick={() => handleToggleReview(currentQuestion.id)}
              aria-pressed={isCurrentMarked}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                isCurrentMarked
                  ? 'bg-amber-100 border-amber-400 text-amber-950 hover:bg-amber-200/70'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-amber-50 hover:border-amber-300 hover:text-amber-900'
              }`}
            >
              <Flag className="w-4 h-4" aria-hidden="true" />
              {isCurrentMarked ? 'Marked for Review' : 'Skip / Mark for Review'}
            </button>

            {currentIndex < quiz.questions.length - 1 ? (
              <button
                type="button"
                onClick={() =>
                  setCurrentIndex((i) => Math.min(quiz.questions.length - 1, i + 1))
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                Next
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleRequestSubmit}
                className="px-5 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                Submit Quiz
              </button>
            )}
          </div>
        </section>

        {/* Desktop side Question Navigation Palette */}
        <aside className="hidden lg:block bg-white border border-slate-200 rounded-xl p-5 sticky top-20">
          <p className="text-xs font-semibold text-slate-900 mb-3">
            Question Navigator
          </p>

          {renderPaletteGrid()}

          <div className="border-t border-slate-200 mt-4 pt-4 mb-4">
            <p className="text-xs text-slate-600 leading-relaxed flex items-start gap-2">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Switching tabs, minimizing, or leaving this page submits your attempt automatically.
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={handleRequestSubmit}
            className="w-full px-4 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            Submit Quiz
          </button>
        </aside>
      </div>

      {/* Mobile bottom submit bar */}
      <div className="lg:hidden mt-5">
        <button
          type="button"
          onClick={handleRequestSubmit}
          className="w-full px-4 py-3 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap"
        >
          Submit Quiz ({answeredCount}/{quiz.questions.length} answered)
        </button>
      </div>

      {/* Unanswered Questions Confirmation Popup */}
      {showSubmitConfirm && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="submit-confirm-title"
          onClick={() => setShowSubmitConfirm(false)}
        >
          <div
            className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 shrink-0">
                  <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                </div>
                <h2
                  id="submit-confirm-title"
                  className="text-base font-semibold text-slate-900 pt-1.5"
                >
                  Submit with unanswered questions?
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowSubmitConfirm(false)}
                aria-label="Close confirmation dialog"
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed mb-3">
              You have{' '}
              <span className="font-semibold text-slate-900 tabular-nums">
                {skippedCount} unanswered question{skippedCount === 1 ? '' : 's'}
              </span>
              . Are you sure you want to submit?
            </p>

            <div className="bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5 text-xs font-mono tabular-nums text-slate-700 mb-5">
              Answered: {answeredCount} | Skipped: {skippedCount} | Review: {reviewCount}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={handleReviewSkipped}
                className="px-4 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                Review Skipped
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSubmitConfirm(false);
                  void submitQuiz('manual');
                }}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                Submit Quiz
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
