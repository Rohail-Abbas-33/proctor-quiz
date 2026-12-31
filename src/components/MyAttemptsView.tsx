import { useState } from 'react';
import { CheckCircle2, FileText, XCircle } from 'lucide-react';
import type { Quiz, QuizAttempt } from '../types';
import { formatDuration, formatTimestamp, isPassingPercentage } from '../utils/format';
import { AttemptDetailModal } from './AttemptDetailModal';
import { SubmissionStatus } from './SubmissionStatus';

interface MyAttemptsViewProps {
  attempts: QuizAttempt[];
  quizzesById: Record<string, Quiz>;
  isLoading: boolean;
  onGoToAssessments: () => void;
}

export function MyAttemptsView({
  attempts,
  quizzesById,
  isLoading,
  onGoToAssessments,
}: MyAttemptsViewProps) {
  const [selectedAttempt, setSelectedAttempt] = useState<QuizAttempt | null>(null);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 animate-fade-rise">
      {/* Royal Premium Header Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B1120] via-[#0F1A36] to-[#172554] border border-[#D4AF37]/30 px-6 py-8 sm:px-10 sm:py-9 mb-7 shadow-lg shadow-[#0B1120]/15">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -right-16 h-56 w-56 rounded-full bg-[#D4AF37]/14 blur-3xl"
        />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[13px] font-medium tracking-[0.08em] text-[#F5DEB3] mb-2">
              Student Record
            </p>
            <h1 className="text-3xl sm:text-[36px] font-bold tracking-tight text-white">
              Assessment History
            </h1>
            <p className="text-[15.5px] font-normal text-slate-300 mt-1.5 leading-relaxed">
              Review your scores, submission status, and detailed answer sheets.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToAssessments}
            className="royal-btn-gold px-5.5 py-2.5 text-[14.5px] font-semibold rounded-xl transition-all duration-200 ease-out cursor-pointer whitespace-nowrap"
          >
            Browse Assessment Library
          </button>
        </div>
      </div>

      <div className="royal-glass rounded-2xl overflow-hidden">
        {isLoading ? (
          <div className="p-6 space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-12 bg-[#F1F5F9] rounded-lg animate-pulse" />
            ))}
          </div>
        ) : attempts.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <h2 className="text-xl font-semibold text-[#172033] mb-2">
              No Assessments Completed Yet
            </h2>
            <p className="text-[15px] font-normal text-[#64748B] mb-7 max-w-md mx-auto leading-relaxed">
              Completed and automatically submitted examinations will appear here with your score and answer sheet.
            </p>
            <button
              type="button"
              onClick={onGoToAssessments}
              className="royal-btn-gold px-6 py-3 text-[15px] font-semibold rounded-xl transition-all duration-200 ease-out cursor-pointer"
            >
              Start an Assessment
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gradient-to-r from-[#0B1120] via-[#172554] to-[#172554] border-b-2 border-[#D4AF37]/60 text-[12.5px] font-semibold tracking-[0.02em] text-[#F5DEB3]">
                  <th className="py-3.5 px-4 whitespace-nowrap">Roll No</th>
                  <th className="py-3.5 px-4">Assessment Title</th>
                  <th className="py-3.5 px-4 text-right whitespace-nowrap">Score</th>
                  <th className="py-3.5 px-4 text-right whitespace-nowrap">Percentage</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Result</th>
                  <th className="py-3.5 px-4 text-right whitespace-nowrap">Time Taken</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Status</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Date & Time</th>
                  <th className="py-3.5 px-4 text-right whitespace-nowrap">Answer Sheet</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-[14.5px]">
                {attempts.map((attempt) => {
                  const passed = isPassingPercentage(attempt.percentage);
                  return (
                    <tr
                      key={attempt.id}
                      className="odd:bg-slate-50/85 even:bg-blue-50/55 hover:bg-blue-100/65 transition-colors"
                    >
                      <td className="py-4 px-4 font-numeric font-semibold text-[#172033] whitespace-nowrap">
                        {attempt.rollNumber || 'N/A'}
                      </td>
                      <td className="py-4 px-4">
                        <p className="font-semibold text-[#172033] whitespace-nowrap">
                          {attempt.quizTitle}
                        </p>
                        <span className="inline-flex items-center mt-1 px-2 py-0.5 rounded-md bg-[#EEF2FF] border border-[#C7D2FE] text-[12px] font-medium text-[#4338CA] whitespace-nowrap">
                          {attempt.quizSubject}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-right font-numeric font-semibold text-[#172033] whitespace-nowrap">
                        {attempt.score}/{attempt.totalQuestions}
                      </td>
                      <td className="py-4 px-4 text-right font-numeric font-bold text-[#1D4ED8] whitespace-nowrap">
                        {attempt.percentage}%
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        {passed ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[13px] font-semibold rounded-lg border bg-[#ECFDF5] border-[#A7F3D0] text-[#059669]">
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Pass
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[13px] font-semibold rounded-lg border bg-[#FFF1F2] border-[#FECDD3] text-[#E11D48]">
                            <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            Fail
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-4 text-right font-numeric font-medium text-[#172033] whitespace-nowrap">
                        {formatDuration(attempt.timeSpentSeconds)}
                      </td>
                      <td className="py-4 px-4">
                        <SubmissionStatus reason={attempt.submittedReason} showCode={false} />
                      </td>
                      <td className="py-4 px-4 font-numeric text-[13.5px] font-normal text-[#64748B] whitespace-nowrap">
                        {formatTimestamp(
                          attempt.submittedAt,
                          attempt.startedAtMs + attempt.timeSpentSeconds * 1000,
                        )}
                      </td>
                      <td className="py-4 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedAttempt(attempt)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13.5px] font-semibold text-[#1D4ED8] bg-[#EEF2FF] border border-[#BFDBFE] rounded-xl hover:bg-[#1D4ED8] hover:text-white hover:border-[#1D4ED8] active:scale-[0.98] transition-all duration-200 ease-out cursor-pointer whitespace-nowrap"
                        >
                          <FileText className="w-4 h-4" aria-hidden="true" />
                          View Sheet
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedAttempt && (
        <AttemptDetailModal
          attempt={selectedAttempt}
          quiz={quizzesById[selectedAttempt.quizId]}
          onClose={() => setSelectedAttempt(null)}
        />
      )}
    </div>
  );
}
