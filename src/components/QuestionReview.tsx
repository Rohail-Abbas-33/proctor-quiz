import { useMemo, useState } from 'react';
import { CheckCircle2, MinusCircle, XCircle } from 'lucide-react';
import type { QuizQuestion } from '../types';
import { toTitleCase } from '../utils/format';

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
          <h2 className="text-[22px] font-semibold text-[#172033]">
            Answer Sheet Review
          </h2>
          <p className="text-[14px] font-normal text-[#64748B] mt-0.5">
            Green indicates the correct answer. Red highlights an incorrect selection.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Filter reviewed questions"
          className="flex items-center gap-1 p-1 bg-white rounded-xl border border-[#DBEAFE] shadow-xs"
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
                className={`px-3.5 py-1.5 text-[13.5px] font-semibold rounded-lg transition-all duration-200 ease-out active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#172554] text-[#F5DEB3] shadow-sm'
                    : 'text-[#64748B] hover:bg-[#EEF2FF] hover:text-[#1D4ED8]'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            );
          })}
        </div>
      </div>

      {filteredItems.length === 0 ? (
        <div className="royal-glass rounded-2xl px-6 py-12 text-center">
          <p className="text-[15px] font-medium text-[#172033]">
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
              className="royal-glass rounded-2xl p-6 sm:p-7"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
                <h3 className="text-[17px] font-semibold text-[#172033] leading-snug max-w-2xl">
                  <span className="font-numeric font-bold text-[#1D4ED8] mr-2">
                    Q{index + 1}.
                  </span>
                  {toTitleCase(question.prompt)}
                </h3>

                {isCorrect ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[13px] font-semibold rounded-lg border bg-[#ECFDF5] border-[#A7F3D0] text-[#059669] whitespace-nowrap shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Correct
                  </span>
                ) : isAnswered ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[13px] font-semibold rounded-lg border bg-[#FFF1F2] border-[#FECDD3] text-[#E11D48] whitespace-nowrap shrink-0">
                    <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    Incorrect
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[13px] font-semibold rounded-lg border bg-[#F1F5F9] border-[#CBD5E1] text-[#64748B] whitespace-nowrap shrink-0">
                    <MinusCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    Unanswered
                  </span>
                )}
              </div>

              <div className="space-y-2.5">
                {question.options.map((option, optIdx) => {
                  const isStudentChoice = isAnswered && selectedIndex === optIdx;
                  const isCorrectOption = optIdx === question.correctIndex;
                  const letter = String.fromCharCode(65 + optIdx);

                  let rowClass = 'bg-[#F8FAFC] border-[#E2E8F0] text-[#172033]';
                  let letterClass = 'bg-white border border-[#CBD5E1] text-[#64748B]';
                  let statusText: string | null = null;
                  let statusIcon: 'check' | 'x' | null = null;

                  if (isStudentChoice && isCorrectOption) {
                    rowClass = 'bg-[#ECFDF5] border-[#6EE7B7] text-[#064E3B]';
                    letterClass = 'bg-[#059669] text-white border border-[#059669]';
                    statusText = 'Your answer · Correct';
                    statusIcon = 'check';
                  } else if (isStudentChoice && !isCorrectOption) {
                    rowClass = 'bg-[#FFF1F2] border-[#FDA4AF] text-[#881337]';
                    letterClass = 'bg-[#E11D48] text-white border border-[#E11D48]';
                    statusText = 'Your answer · Incorrect';
                    statusIcon = 'x';
                  } else if (!isCorrect && isCorrectOption) {
                    rowClass = 'bg-[#ECFDF5] border-[#6EE7B7] text-[#064E3B]';
                    letterClass = 'bg-[#059669] text-white border border-[#059669]';
                    statusText = 'Correct answer';
                    statusIcon = 'check';
                  }

                  return (
                    <div
                      key={`${question.id}_opt_${optIdx}`}
                      className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl border text-[15px] font-medium transition-colors ${rowClass}`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-7.5 h-7.5 rounded-lg text-[13px] font-semibold flex items-center justify-center shrink-0 ${letterClass}`}
                        >
                          {letter}
                        </span>
                        <span className="leading-snug break-words">
                          {toTitleCase(option)}
                        </span>
                      </div>

                      {statusText && (
                        <span
                          className={`inline-flex items-center gap-1.5 text-[13px] font-semibold whitespace-nowrap shrink-0 ${
                            statusIcon === 'check' ? 'text-[#059669]' : 'text-[#E11D48]'
                          }`}
                        >
                          {statusIcon === 'check' ? (
                            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <XCircle className="w-4 h-4" aria-hidden="true" />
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
