import { useEffect } from 'react';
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

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B1120]/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="attempt-detail-title"
      onClick={onClose}
    >
      <div
        className="bg-gradient-to-br from-[#F8FAFC] via-[#F4F7FF] to-[#FDF8EE] border border-[#CBD5E1] rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl shadow-[#0B1120]/30 animate-modal-pop"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-gradient-to-r from-[#0B1120] via-[#0F1A36] to-[#172554] flex items-start justify-between gap-4 px-6 sm:px-8 py-5 border-b-2 border-[#D4AF37]/50">
          <div className="min-w-0">
            <p className="font-['Poppins',sans-serif] text-[12px] font-bold uppercase tracking-[0.09em] text-[#F5DEB3] mb-1">
              Assessment Report · {attempt.quizSubject}
            </p>
            <h2
              id="attempt-detail-title"
              className="font-['Times_New_Roman',Times,serif] text-2xl sm:text-[28px] font-bold text-white truncate"
            >
              {attempt.quizTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report"
            className="p-2 text-slate-300 hover:text-white hover:bg-white/10 active:scale-95 rounded-lg transition-all duration-200 ease-out cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-y-auto px-5 sm:px-8 py-6 space-y-6">
          {/* Result Scorecard */}
          <div className="royal-glass rounded-2xl p-6 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#DBEAFE]">
              <div className="min-w-0">
                <p className="font-['Poppins',sans-serif] text-[11.5px] font-bold uppercase tracking-[0.08em] text-slate-700 mb-0.5">Candidate</p>
                <p className="font-['Times_New_Roman',Times,serif] text-[24px] font-bold tracking-tight text-slate-950">
                  {attempt.studentName}
                </p>
                <div className="font-['Poppins',sans-serif] flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[13.5px] font-medium text-slate-700 mt-1">
                  <span className="font-numeric font-bold text-slate-900">
                    Roll No: {attempt.rollNumber || 'N/A'}
                  </span>
                  <span aria-hidden="true" className="text-slate-400">·</span>
                  <span>{attempt.studentEmail}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {passed ? (
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[14px] font-bold rounded-lg border bg-[#ECFDF5] border-[#A7F3D0] text-[#059669]">
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    Pass
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[14px] font-bold rounded-lg border bg-[#FFF1F2] border-[#FECDD3] text-[#E11D48]">
                    <XCircle className="w-4 h-4" aria-hidden="true" />
                    Fail
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 pt-5">
              <div>
                <p className="text-[12.5px] font-bold uppercase tracking-[0.06em] text-slate-700 mb-1">Score</p>
                <p className="text-[30px] font-numeric font-extrabold text-slate-950 leading-none">
                  {attempt.score}/{attempt.totalQuestions}
                </p>
              </div>
              <div>
                <p className="text-[12.5px] font-bold uppercase tracking-[0.06em] text-slate-700 mb-1">Percentage</p>
                <p
                  className={`text-[30px] font-numeric font-extrabold leading-none ${
                    passed ? 'text-[#059669]' : 'text-[#E11D48]'
                  }`}
                >
                  {attempt.percentage}%
                </p>
              </div>
              <div>
                <p className="text-[12.5px] font-bold uppercase tracking-[0.06em] text-slate-700 mb-1">Time Taken</p>
                <p className="text-[30px] font-numeric font-extrabold text-slate-950 leading-none">
                  {formatDuration(attempt.timeSpentSeconds)}
                </p>
                <p className="text-[13px] font-numeric font-semibold text-slate-700 mt-1">
                  of {formatDuration(attempt.durationSeconds)}
                </p>
              </div>
              <div>
                <p className="text-[12.5px] font-bold uppercase tracking-[0.06em] text-slate-700 mb-1.5">Submission Status</p>
                <SubmissionStatus reason={attempt.submittedReason} showCode={false} />
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-300/80 flex flex-wrap items-center justify-between gap-2 text-[13.5px] font-semibold text-slate-700">
              <span className="font-['Lora',Georgia,serif] font-medium">{statusMeta.label}</span>
              <span className="font-numeric font-bold text-slate-900">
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
            <div className="royal-glass rounded-2xl p-6 text-center text-[15px] font-medium text-slate-700">
              The original assessment questions are no longer available because this assessment was removed.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
