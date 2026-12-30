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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            My Attempts
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Review your scores, submission status, and full marked MCQ sheets.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToAssessments}
          className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
        >
          Browse Assessments
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {isLoading ? (
          <div className="p-6 space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-11 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : attempts.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <h2 className="text-base font-semibold text-slate-900 mb-1">
              No attempts yet
            </h2>
            <p className="text-sm text-slate-600 mb-5">
              Completed and auto-submitted quizzes will appear here with their score and marked sheet.
            </p>
            <button
              type="button"
              onClick={onGoToAssessments}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Start an Assessment
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">Roll No</th>
                  <th className="py-3 px-4">Quiz Title</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Score</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Percentage</th>
                  <th className="py-3 px-4 whitespace-nowrap">Result</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Time Taken</th>
                  <th className="py-3 px-4 whitespace-nowrap">Submission Status</th>
                  <th className="py-3 px-4 whitespace-nowrap">Date/Time</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Sheet</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {attempts.map((attempt) => {
                  const passed = isPassingPercentage(attempt.percentage);
                  return (
                    <tr key={attempt.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-800 whitespace-nowrap">
                        {attempt.rollNumber || 'N/A'}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-slate-900 whitespace-nowrap">
                          {attempt.quizTitle}
                        </p>
                        <p className="text-xs text-slate-500 whitespace-nowrap">
                          {attempt.quizSubject}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                        {attempt.score}/{attempt.totalQuestions}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {attempt.percentage}%
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {passed ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-md border bg-emerald-50 border-emerald-200 text-emerald-800">
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            Pass
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-md border bg-red-50 border-red-200 text-red-800">
                            <XCircle className="w-3 h-3" aria-hidden="true" />
                            Fail
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {formatDuration(attempt.timeSpentSeconds)}
                      </td>
                      <td className="py-3.5 px-4">
                        <SubmissionStatus reason={attempt.submittedReason} showCode />
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {formatTimestamp(
                          attempt.submittedAt,
                          attempt.startedAtMs + attempt.timeSpentSeconds * 1000,
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedAttempt(attempt)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <FileText className="w-3.5 h-3.5" aria-hidden="true" />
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
