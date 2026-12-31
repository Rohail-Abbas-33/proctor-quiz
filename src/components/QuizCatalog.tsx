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
import { AuthCard } from './AuthCard';
import { FallingQuizElements } from './FallingQuizElements';

interface QuizCatalogProps {
  user: User | null;
  isAdmin: boolean;
  quizzes: Quiz[];
  isLoading: boolean;
  isSeeding: boolean;
  isSigningIn: boolean;
  onSignIn: () => void;
  onAuthSuccess?: (displayName?: string) => void;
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
  onAuthSuccess,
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
      <>
        <FallingQuizElements />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B1120] via-[#0F1A36] to-[#172554] border border-[#D4AF37]/30 p-8 sm:p-12 lg:p-16 shadow-xl shadow-[#0B1120]/20 animate-fade-rise">
            <FallingQuizElements variant="banner" />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-28 -right-24 h-80 w-80 rounded-full bg-[#D4AF37]/12 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-28 -left-20 h-80 w-80 rounded-full bg-[#172554]/50 blur-3xl"
            />

            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-7 flex flex-col justify-center">
                <p className="text-[13px] font-medium tracking-[0.08em] text-[#F5DEB3] mb-4">
                  Timed Academic Assessments
                </p>
                <h1 className="text-3xl sm:text-5xl lg:text-[52px] font-bold tracking-tight text-white leading-[1.09] max-w-2xl mb-5">
                  Refined Assessments With{' '}
                  <span className="text-[#D4AF37]">Transparent</span> Integrity Monitoring
                </h1>
                <p className="text-base sm:text-[17px] font-normal text-slate-300 leading-relaxed max-w-xl mb-7">
                  Sign in or register an account to explore the assessment library and complete timed multiple-choice examinations monitored through the Page Visibility API.
                </p>

                <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-[14px] font-medium text-slate-200 mb-7">
                  <span className="inline-flex items-center gap-2">
                    <Eye className="w-4 h-4 text-[#D4AF37] shrink-0" aria-hidden="true" />
                    Page Visibility API monitoring
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#F5DEB3] shrink-0" aria-hidden="true" />
                    Randomized questions & options
                  </span>
                </div>

                <div className="bg-amber-400/12 border border-[#D4AF37]/40 rounded-xl p-4 sm:p-5 max-w-xl backdrop-blur-sm">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-[#F5DEB3] shrink-0 mt-0.5" aria-hidden="true" />
                    <p className="text-[14px] sm:text-[14.5px] font-medium text-white leading-relaxed">
                      Do not minimize, switch tabs, or leave this page — doing so will automatically submit your assessment.
                    </p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5">
                <AuthCard
                  variant="dark"
                  isGoogleSigningIn={isSigningIn}
                  onGoogleSignIn={onSignIn}
                  onAuthSuccess={onAuthSuccess}
                />
              </div>
            </div>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <FallingQuizElements />
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 animate-fade-rise">
        {/* Royal Premium Header Banner */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B1120] via-[#0F1A36] to-[#172554] border border-[#D4AF37]/30 px-6 py-8 sm:px-10 sm:py-10 mb-7 shadow-lg shadow-[#0B1120]/15">
          <FallingQuizElements variant="banner" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -right-16 h-60 w-60 rounded-full bg-[#D4AF37]/14 blur-3xl"
          />
          <div className="relative z-10 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[13px] font-medium tracking-[0.08em] text-[#F5DEB3] mb-2">
                Assessment Portal
              </p>
              <h1 className="text-3xl sm:text-[38px] font-bold tracking-tight text-white leading-tight">
                Assessment Library
              </h1>
              <p className="text-[15.5px] sm:text-base font-normal text-slate-300 mt-2 max-w-2xl leading-relaxed">
                Browse by subject area and select an assessment to review the guidelines and begin your timed examination.
              </p>
            </div>
            <div className="text-[14.5px] font-numeric font-semibold text-[#F5DEB3] bg-[#0B1120]/60 border border-[#D4AF37]/40 rounded-xl px-4 py-2.5 backdrop-blur-sm">
              {quizzes.length} Published {quizzes.length === 1 ? 'Assessment' : 'Assessments'}
            </div>
          </div>
        </div>

        {/* Mandatory pre-exam warning banner */}
        <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-xl px-5 py-4 mb-9 flex items-start gap-3 shadow-sm shadow-[#D97706]/8">
          <AlertTriangle className="w-5 h-5 text-[#D97706] shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-[14.5px] font-medium text-[#92400E] leading-relaxed">
            Do not minimize, switch tabs, or leave this page — doing so will automatically submit your assessment.
          </p>
        </div>

        {isLoading ? (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="bg-slate-50/90 border border-slate-300 rounded-xl h-20 animate-pulse" />
              ))}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[0, 1, 2].map((i) => (
                <div key={i} className="bg-slate-50/90 border border-slate-300 rounded-2xl p-6 h-60 animate-pulse" />
              ))}
            </div>
          </div>
        ) : quizzes.length === 0 ? (
          <div className="royal-card rounded-2xl px-6 py-16 text-center">
            <h2 className="text-xl font-semibold text-[#172033] mb-2">
              No Assessments Published Yet
            </h2>
            <p className="text-[15px] font-normal text-[#64748B] max-w-md mx-auto mb-7 leading-relaxed">
              {isAdmin
                ? 'Publish the sample assessments or create a custom examination in the Admin Dashboard.'
                : 'An administrator has not published any assessments yet. Please check back shortly.'}
            </p>
            {isAdmin && (
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={isSeeding}
                  onClick={onSeedSampleQuizzes}
                  className="royal-btn-gold px-6 py-3 text-[15px] font-semibold rounded-xl transition-all duration-200 ease-out cursor-pointer disabled:opacity-60"
                >
                  {isSeeding ? 'Publishing...' : 'Publish Sample Assessments'}
                </button>
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="royal-btn-navy px-6 py-3 text-[15px] font-semibold rounded-xl transition-all duration-200 ease-out cursor-pointer"
                >
                  Open Admin Dashboard
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Clickable Category Filter Cards */}
            <section className="mb-10" aria-label="Assessment categories">
              <h2 className="text-[14px] font-semibold tracking-[0.04em] text-[#64748B] mb-4">
                Subject Categories
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
                {categories.map((cat) => {
                  const Icon = getCategoryIcon(cat.name);
                  const isSelected = effectiveCategory === cat.name;
                  return (
                    <button
                      key={cat.name}
                      type="button"
                      onClick={() => setSelectedCategory(cat.name)}
                      aria-pressed={isSelected}
                      className={`text-left rounded-xl border p-4 transition-all duration-200 ease-out active:scale-[0.98] cursor-pointer flex items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${
                        isSelected
                          ? 'bg-gradient-to-br from-[#0B1120] to-[#172554] border-[#D4AF37]/80 text-white shadow-md shadow-[#172554]/20'
                          : 'royal-card text-[#172033] hover:border-[#2563EB]/50'
                      }`}
                    >
                      <div
                        className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                          isSelected
                            ? 'bg-[#D4AF37] text-[#0B1120]'
                            : 'bg-[#EEF2FF] text-[#4338CA] border border-[#C7D2FE]'
                        }`}
                      >
                        <Icon className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[14.5px] font-semibold truncate">{cat.name}</p>
                        <p
                          className={`text-[13px] font-numeric font-medium ${
                            isSelected ? 'text-[#F5DEB3]' : 'text-[#64748B]'
                          }`}
                        >
                          {cat.count} {cat.count === 1 ? 'assessment' : 'assessments'}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Assessment Library Grid */}
            <section aria-label="Available assessments">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
                <h2 className="text-[22px] font-semibold text-[#172033]">
                  {effectiveCategory === 'All'
                    ? 'All Assessments'
                    : `${effectiveCategory} Assessments`}
                </h2>
                <span className="text-[14px] font-numeric font-medium text-[#64748B]">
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
                      className="royal-card rounded-2xl p-6 sm:p-7 flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3 mb-5">
                          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#0B1120] to-[#172554] border border-[#D4AF37]/40 flex items-center justify-center text-[#F5DEB3] shrink-0 shadow-sm shadow-[#0B1120]/20">
                            <Icon className="w-5 h-5" aria-hidden="true" />
                          </div>
                          <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#EEF2FF] border border-[#C7D2FE] text-[12.5px] font-semibold text-[#4338CA] truncate max-w-[68%]">
                            {quiz.subject}
                          </span>
                        </div>

                        <h3 className="text-[19px] font-semibold text-[#172033] mb-2 leading-snug">
                          {quiz.title}
                        </h3>
                        <p className="text-[14.5px] font-normal text-[#64748B] leading-relaxed mb-6 line-clamp-3">
                          {quiz.description}
                        </p>
                      </div>

                      <div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13.5px] font-medium text-[#172033] border-t border-[#DBEAFE] pt-4 mb-5">
                          <span className="inline-flex items-center gap-1.5 tabular-nums">
                            <Clock className="w-4 h-4 text-[#D97706]" aria-hidden="true" />
                            {formatMinutesLabel(quiz.durationSeconds)}
                          </span>
                          <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                          <span className="inline-flex items-center gap-1.5 tabular-nums">
                            <HelpCircle className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
                            {questionTotal} {questionTotal === 1 ? 'Question' : 'Questions'}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => onStartQuiz(quiz)}
                          className="royal-btn-navy w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-[14.5px] font-semibold rounded-xl transition-all duration-200 ease-out cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] focus-visible:ring-offset-2 focus-visible:ring-offset-white"
                        >
                          View Details & Start
                          <ArrowRight className="w-4.5 h-4.5 text-[#D4AF37]" aria-hidden="true" />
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
    </>
  );
}
