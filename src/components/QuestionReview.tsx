import { useMemo, useState } from 'react';
import { CheckCircle2, MinusCircle, XCircle } from 'lucide-react';
import type { QuizQuestion } from '../types';

interface QuestionReviewProps {
  questions: QuizQuestion[];
  answers: Record<string, number>;
}

type ReviewFilter = 'all' | 'correct' | 'incorrect';

export function QuestionReview({ questions, answers }: QuestionReviewProps) {
  const [filter, setFilter] = useState<ReviewFilter>('all');

  const items = useMemo(() => {
    return questions.map((question, index) => {
      const selectedIndex = answers[question.id];
      const isAnswered = selectedIndex !== undefined && selectedIndex !== null;
      const isCorrect = isAnswered && selectedIndex === question.correctIndex;
      return {
        question,
        index,
        selectedIndex,
        isAnswered,
        isCorrect,
      };
    });
  }, [questions, answers]);

  const counts = useMemo(() => {
    const correct = items.filter((item) => item.isCorrect).length;
    const incorrect = items.length - correct;
    return { all: items.length, correct, incorrect };
  }, [items]);

  const filteredItems = useMemo(() => {
    if (filter === 'correct') return items.filter((item) => item.isCorrect);
    if (filter === 'incorrect') return items.filter((item) => !item.isCorrect);
    return items;
  }, [items, filter]);

  const tabs: { id: ReviewFilter; label: string; count: number }[] = [
    { id: 'all', label: 'All Questions', count: counts.all },
    { id: 'correct', label: 'Correct', count: counts.correct },
    { id: 'incorrect', label: 'Incorrect', count: counts.incorrect },
  ];

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Question-by-Question Review
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Green highlights the correct answer. Red marks an incorrect selection.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Filter reviewed questions"
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200/80"
        >
          {tabs.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            );
          })}
        </div>
      </div>

      {filteredItems.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl px-6 py-10 text-center">
          <p className="text-sm font-medium text-slate-900">
            {filter === 'correct'
              ? 'No correctly answered questions in this attempt.'
              : 'No incorrect or unanswered questions — every answer was correct.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredItems.map(({ question, index, selectedIndex, isAnswered, isCorrect }) => (
            <article
              key={question.id}
              className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                <h3 className="text-sm sm:text-base font-semibold text-slate-900 leading-snug max-w-2xl">
                  <span className="font-mono text-slate-500 mr-2 tabular-nums">
                    Q{index + 1}.
                  </span>
                  {question.prompt}
                </h3>

                {isCorrect ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border bg-emerald-50 border-emerald-200 text-emerald-800 whitespace-nowrap shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Correct
                  </span>
                ) : isAnswered ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border bg-red-50 border-red-200 text-red-800 whitespace-nowrap shrink-0">
                    <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    Incorrect
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border bg-slate-100 border-slate-200 text-slate-700 whitespace-nowrap shrink-0">
                    <MinusCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    Unanswered
                  </span>
                )}
              </div>

              <div className="space-y-2">
                {question.options.map((option, optIdx) => {
                  const isStudentChoice = isAnswered && selectedIndex === optIdx;
                  const isCorrectOption = optIdx === question.correctIndex;
                  const letter = String.fromCharCode(65 + optIdx);

                  let rowClass = 'bg-slate-50/50 border-slate-200 text-slate-700';
                  let letterClass = 'bg-white border border-slate-200 text-slate-600';
                  let statusText: string | null = null;
                  let statusIcon: 'check' | 'x' | null = null;

                  if (isStudentChoice && isCorrectOption) {
                    rowClass = 'bg-emerald-50 border-emerald-400 text-emerald-950 font-medium';
                    letterClass = 'bg-emerald-600 text-white border border-emerald-600';
                    statusText = 'Your answer · Correct';
                    statusIcon = 'check';
                  } else if (isStudentChoice && !isCorrectOption) {
                    rowClass = 'bg-red-50 border-red-400 text-red-950 font-medium';
                    letterClass = 'bg-red-600 text-white border border-red-600';
                    statusText = 'Your answer · Incorrect';
                    statusIcon = 'x';
                  } else if (!isCorrect && isCorrectOption) {
                    rowClass = 'bg-emerald-50 border-emerald-400 text-emerald-950 font-medium';
                    letterClass = 'bg-emerald-600 text-white border border-emerald-600';
                    statusText = 'Correct answer';
                    statusIcon = 'check';
                  }

                  return (
                    <div
                      key={`${question.id}_opt_${optIdx}`}
                      className={`flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border text-sm ${rowClass}`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-md text-xs font-mono font-semibold flex items-center justify-center shrink-0 ${letterClass}`}
                        >
                          {letter}
                        </span>
                        <span className="leading-snug break-words">{option}</span>
                      </div>

                      {statusText && (
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap shrink-0 ${
                            statusIcon === 'check' ? 'text-emerald-800' : 'text-red-800'
                          }`}
                        >
                          {statusIcon === 'check' ? (
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          {statusText}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
