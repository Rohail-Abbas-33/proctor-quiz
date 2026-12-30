import { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Eye,
  HelpCircle,
  ShieldCheck,
} from 'lucide-react';
import type { Quiz } from '../types';
import { getCategoryIcon } from '../utils/categories';
import { formatMinutesLabel } from '../utils/format';

interface QuizCatalogProps {
  user: User | null;
  isAdmin: boolean;
  quizzes: Quiz[];
  isLoading: boolean;
  isSeeding: boolean;
  isSigningIn: boolean;
  onSignIn: () => void;
  onStartQuiz: (quiz: Quiz) => void;
  onSeedSampleQuizzes: () => void;
  onOpenAdmin: () => void;
}

export function QuizCatalog({
  user,
  isAdmin,
  quizzes,
  isLoading,
  isSeeding,
  isSigningIn,
  onSignIn,
  onStartQuiz,
  onSeedSampleQuizzes,
  onOpenAdmin,
}: QuizCatalogProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const quiz of quizzes) {
      const cat = quiz.subject.trim() || 'General';
      counts.set(cat, (counts.get(cat) || 0) + 1);
    }
    const entries = Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
    return [{ name: 'All', count: quizzes.length }, ...entries];
  }, [quizzes]);

  const effectiveCategory =
    selectedCategory === 'All' ||
    categories.some((c) => c.name === selectedCategory)
      ? selectedCategory
      : 'All';

  const visibleQuizzes = useMemo(() => {
    if (effectiveCategory === 'All') return quizzes;
    return quizzes.filter(
      (q) => (q.subject.trim() || 'General') === effectiveCategory,
    );
  }, [quizzes, effectiveCategory]);

  if (!user) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-xs font-medium text-slate-500 mb-3">
              Timed online assessments
            </p>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.1] max-w-2xl mb-5">
              Focused assessments with transparent anti-cheat monitoring
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl mb-8">
              Browse categorized quiz packs and take timed multiple-choice exams with automatic submission powered strictly by the Page Visibility API and page lifecycle events.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                disabled={isSigningIn}
                onClick={onSignIn}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                {isSigningIn ? 'Signing in...' : 'Sign in with Google'}
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900 mb-4">
                How submission monitoring works
              </h2>
              <div className="space-y-4 text-sm text-slate-600">
                <div className="flex items-start gap-3">
                  <Eye className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <p>
                    <span className="font-medium text-slate-900">Page Visibility only:</span>{' '}
                    Switching tabs, minimizing the browser, or closing/refreshing auto-submits the attempt. No <span className="font-mono text-xs text-slate-800">blur</span> listeners are used.
                  </p>
                </div>
                <div className="flex items-start gap-3">
                  <ShieldCheck className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <p>
                    <span className="font-medium text-slate-900">Recorded status flags:</span>{' '}
                    Every Firestore attempt logs{' '}
                    <span className="font-mono text-xs text-slate-800">manual</span>,{' '}
                    <span className="font-mono text-xs text-slate-800">tab_switched_or_minimized</span>, or{' '}
                    <span className="font-mono text-xs text-slate-800">time_up</span>.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 bg-amber-50 border border-amber-200 rounded-lg p-4">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="text-xs font-medium text-amber-900 leading-relaxed">
                  Do not minimize, switch tabs, or leave this page — doing so will automatically submit your quiz.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Assessments & Quiz Packs
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Browse by category and select a quiz pack to review rules and start.
          </p>
        </div>
      </div>

      {/* Mandatory pre-quiz warning banner */}
      <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 mb-7 flex items-start gap-2.5">
        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
        <p className="text-sm text-amber-900">
          Do not minimize, switch tabs, or leave this page — doing so will automatically submit your quiz.
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="bg-white border border-slate-200 rounded-xl h-20 animate-pulse" />
            ))}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[0, 1, 2].map((i) => (
              <div key={i} className="bg-white border border-slate-200 rounded-xl p-6 h-56 animate-pulse" />
            ))}
          </div>
        </div>
      ) : quizzes.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl px-6 py-16 text-center">
          <h2 className="text-base font-semibold text-slate-900 mb-1">
            No assessments published yet
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto mb-6">
            {isAdmin
              ? 'Publish the sample quiz pack or create a custom assessment in the Admin Dashboard.'
              : 'An administrator has not published any quizzes yet. Check back shortly.'}
          </p>
          {isAdmin && (
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                disabled={isSeeding}
                onClick={onSeedSampleQuizzes}
                className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60"
              >
                {isSeeding ? 'Publishing...' : 'Publish 3 Sample Quizzes'}
              </button>
              <button
                type="button"
                onClick={onOpenAdmin}
                className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Open Admin Dashboard
              </button>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Clickable Category Filter Cards */}
          <section className="mb-8" aria-label="Quiz categories">
            <h2 className="text-xs font-semibold text-slate-500 mb-3">
              Categories
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {categories.map((cat) => {
                const Icon = getCategoryIcon(cat.name);
                const isSelected = effectiveCategory === cat.name;
                return (
                  <button
                    key={cat.name}
                    type="button"
                    onClick={() => setSelectedCategory(cat.name)}
                    aria-pressed={isSelected}
                    className={`text-left rounded-xl border p-4 transition-colors cursor-pointer flex items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                      isSelected
                        ? 'bg-slate-900 border-slate-900 text-white'
                        : 'bg-white border-slate-200 text-slate-800 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-white/15 text-white'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{cat.name}</p>
                      <p
                        className={`text-xs font-mono tabular-nums ${
                          isSelected ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        {cat.count} {cat.count === 1 ? 'quiz' : 'quizzes'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Quiz Pack Grid */}
          <section aria-label="Available quiz packs">
            <div className="flex items-center justify-between gap-4 mb-4">
              <h2 className="text-sm font-semibold text-slate-900">
                {effectiveCategory === 'All'
                  ? 'All Quiz Packs'
                  : `${effectiveCategory} Quiz Packs`}
              </h2>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                Showing {visibleQuizzes.length} of {quizzes.length}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {visibleQuizzes.map((quiz) => {
                const Icon = getCategoryIcon(quiz.subject);
                const questionTotal = quiz.questionCount || quiz.questions.length;
                return (
                  <article
                    key={quiz.id}
                    className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between hover:border-slate-300 transition-colors"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3 mb-4">
                        <div className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200/80 flex items-center justify-center text-slate-800 shrink-0">
                          <Icon className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <span className="inline-flex items-center px-2.5 py-1 text-xs font-medium rounded-md bg-slate-100 text-slate-700 border border-slate-200/80 truncate max-w-[65%]">
                          {quiz.subject}
                        </span>
                      </div>

                      <h3 className="text-lg font-bold text-slate-900 mb-2 leading-snug">
                        {quiz.title}
                      </h3>
                      <p className="text-sm text-slate-600 leading-relaxed mb-5 line-clamp-3">
                        {quiz.description}
                      </p>
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600 border-t border-slate-100 pt-4 mb-4">
                        <span className="inline-flex items-center gap-1.5 font-medium tabular-nums">
                          <Clock className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                          {formatMinutesLabel(quiz.durationSeconds)}
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-medium tabular-nums">
                          <HelpCircle className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                          {questionTotal} {questionTotal === 1 ? 'Question' : 'Questions'}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onStartQuiz(quiz)}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                      >
                        Start Quiz
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
