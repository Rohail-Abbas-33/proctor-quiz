import { CheckCircle2, X, XCircle } from 'lucide-react';
import type { Quiz, QuizAttempt } from '../types';
import {
  formatDuration,
  formatTimestamp,
  getSubmissionStatusMeta,
  isPassingPercentage,
} from '../utils/format';
import { QuestionReview } from './QuestionReview';
import { SubmissionStatus } from './SubmissionStatus';

interface AttemptDetailModalProps {
  attempt: QuizAttempt;
  quiz?: Quiz;
  onClose: () => void;
}

export function AttemptDetailModal({ attempt, quiz, onClose }: AttemptDetailModalProps) {
  const statusMeta = getSubmissionStatusMeta(attempt.submittedReason);
  const passed = isPassingPercentage(attempt.percentage);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="attempt-detail-title"
      onClick={onClose}
    >
      <div
        className="bg-slate-50 border border-slate-200 rounded-xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-white flex items-start justify-between gap-4 px-5 sm:px-6 py-4 border-b border-slate-200">
          <div className="min-w-0">
            <p className="text-xs text-slate-500 mb-0.5">
              Marked MCQ Sheet · {attempt.quizSubject}
            </p>
            <h2
              id="attempt-detail-title"
              className="text-lg font-bold text-slate-900 truncate"
            >
              {attempt.quizTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close marked sheet"
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-y-auto px-5 sm:px-6 py-5 space-y-6">
          {/* Result Scorecard */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200">
              <div className="min-w-0">
                <p className="text-xs text-slate-500 mb-1">Student</p>
                <p className="text-lg font-bold text-slate-900">
                  {attempt.studentName}
                </p>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600 mt-1">
                  <span className="font-mono font-medium text-slate-800">
                    Roll No: {attempt.rollNumber || 'N/A'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{attempt.studentEmail}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {passed ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border bg-emerald-50 border-emerald-200 text-emerald-800">
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    Pass
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border bg-red-50 border-red-200 text-red-800">
                    <XCircle className="w-4 h-4" aria-hidden="true" />
                    Fail
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 pt-5">
              <div>
                <p className="text-xs text-slate-500 mb-1">Score</p>
                <p className="text-xl font-bold font-mono tabular-nums text-slate-900">
                  {attempt.score}/{attempt.totalQuestions}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">Percentage</p>
                <p className="text-xl font-bold font-mono tabular-nums text-slate-900">
                  {attempt.percentage}%
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">Time Taken</p>
                <p className="text-xl font-bold font-mono tabular-nums text-slate-900">
                  {formatDuration(attempt.timeSpentSeconds)}
                </p>
                <p className="text-[11px] font-mono tabular-nums text-slate-500">
                  of {formatDuration(attempt.durationSeconds)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1.5">Submission Status</p>
                <SubmissionStatus reason={attempt.submittedReason} showCode />
              </div>
            </div>

            <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>{statusMeta.label}</span>
              <span className="font-mono tabular-nums">
                {formatTimestamp(
                  attempt.submittedAt,
                  attempt.startedAtMs + attempt.timeSpentSeconds * 1000,
                )}
              </span>
            </div>
          </div>

          {quiz ? (
            <QuestionReview questions={quiz.questions} answers={attempt.answers} />
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-6 text-center text-sm text-slate-600">
              The original quiz questions are no longer available because this quiz was deleted.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
