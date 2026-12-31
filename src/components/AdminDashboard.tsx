import { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  Eye,
  EyeOff,
  FileText,
  Lock,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  deleteAttempt,
  deleteQuiz,
  toggleQuizPublished,
} from '../services/quizService';
import type { Quiz, QuizAttempt, SubmittedReason } from '../types';
import {
  exportAttemptsToCsv,
  formatDuration,
  formatMinutesLabel,
  formatTimestamp,
  isPassingPercentage,
} from '../utils/format';
import { AttemptDetailModal } from './AttemptDetailModal';
import { ConfirmDialog } from './ConfirmDialog';
import { FallingQuizElements } from './FallingQuizElements';
import { QuizBuilder } from './QuizBuilder';
import { SubmissionStatus } from './SubmissionStatus';

interface AdminDashboardProps {
  user: User | null;
  isAdmin: boolean;
  quizzes: Quiz[];
  attempts: QuizAttempt[];
  isLoadingQuizzes: boolean;
  isLoadingAttempts: boolean;
  isSeeding: boolean;
  isSigningIn: boolean;
  onSignIn: () => void;
  onSeedSampleQuizzes: () => void;
  onGoToMyAttempts: () => void;
  onNotify: (message: string, tone: 'success' | 'error') => void;
}

type AdminTab = 'results' | 'quizzes';
type ReasonFilter = 'all' | SubmittedReason;

export function AdminDashboard({
  user,
  isAdmin,
  quizzes,
  attempts,
  isLoadingQuizzes,
  isLoadingAttempts,
  isSeeding,
  isSigningIn,
  onSignIn,
  onSeedSampleQuizzes,
  onGoToMyAttempts,
  onNotify,
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('results');
  const [searchQuery, setSearchQuery] = useState('');
  const [reasonFilter, setReasonFilter] = useState<ReasonFilter>('all');
  const [quizFilter, setQuizFilter] = useState<string>('all');
  const [selectedAttempt, setSelectedAttempt] = useState<QuizAttempt | null>(null);
  const [attemptToDelete, setAttemptToDelete] = useState<QuizAttempt | null>(null);
  const [quizToDelete, setQuizToDelete] = useState<Quiz | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [togglingQuizId, setTogglingQuizId] = useState<string | null>(null);

  // Create / Edit quiz builder state
  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingQuiz, setEditingQuiz] = useState<Quiz | null>(null);

  const quizzesById = useMemo(() => {
    const map: Record<string, Quiz> = {};
    for (const q of quizzes) map[q.id] = q;
    return map;
  }, [quizzes]);

  const filteredAttempts = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    return attempts.filter((attempt) => {
      if (reasonFilter !== 'all' && attempt.submittedReason !== reasonFilter) {
        return false;
      }
      if (quizFilter !== 'all' && attempt.quizId !== quizFilter) {
        return false;
      }
      if (needle) {
        const hay = `${attempt.rollNumber || ''} ${attempt.studentName} ${attempt.studentEmail} ${attempt.quizTitle} ${attempt.submittedReason}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [attempts, searchQuery, reasonFilter, quizFilter]);

  const kpis = useMemo(() => {
    const total = attempts.length;
    const manualCount = attempts.filter((a) => a.submittedReason === 'manual').length;
    const tabSwitchedCount = attempts.filter(
      (a) => a.submittedReason === 'tab_switched_or_minimized',
    ).length;
    const timeUpCount = attempts.filter((a) => a.submittedReason === 'time_up').length;
    const passCount = attempts.filter((a) => isPassingPercentage(a.percentage)).length;
    const passRate = total > 0 ? Math.round((passCount / total) * 100) : 0;
    const avgPct =
      total > 0
        ? Math.round(attempts.reduce((sum, a) => sum + a.percentage, 0) / total)
        : 0;
    return {
      total,
      manualCount,
      tabSwitchedCount,
      timeUpCount,
      passCount,
      passRate,
      avgPct,
    };
  }, [attempts]);

  if (!user) {
    return (
      <>
        <FallingQuizElements />
        <div className="relative z-10 max-w-xl mx-auto px-4 sm:px-6 py-20 text-center animate-fade-rise">
          <div className="royal-glass-warm rounded-2xl p-9 sm:p-10">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#0B1120] to-[#172554] border border-[#D4AF37]/35 text-[#F5DEB3] flex items-center justify-center mx-auto mb-4">
              <Lock className="w-5.5 h-5.5" aria-hidden="true" />
            </div>
            <h1 className="font-['Times_New_Roman',Times,serif] text-[26px] font-bold tracking-tight text-slate-950 mb-2.5">
              Administrator Sign-In Required
            </h1>
            <p className="font-['Lora',Georgia,serif] text-[15px] font-normal text-slate-700 mb-7 leading-relaxed">
              Sign in with an authorized administrator Google account to manage assessments, review candidate reports, and monitor submission statuses.
            </p>
            <button
              type="button"
              disabled={isSigningIn}
              onClick={onSignIn}
              className="royal-btn-gold px-7 py-3 text-[15px] font-semibold rounded-xl transition-all duration-200 ease-out cursor-pointer disabled:opacity-60"
            >
              {isSigningIn ? 'Signing in...' : 'Sign In with Google'}
            </button>
          </div>
        </div>
      </>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-20 text-center animate-fade-rise">
        <div className="royal-glass-warm rounded-2xl p-9 sm:p-10">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#0B1120] to-[#172554] border border-[#D4AF37]/35 text-[#F5DEB3] flex items-center justify-center mx-auto mb-4">
            <Lock className="w-5.5 h-5.5" aria-hidden="true" />
          </div>
          <h1 className="font-['Times_New_Roman',Times,serif] text-[26px] font-bold tracking-tight text-slate-950 mb-2.5">
            Administrator Access Restricted
          </h1>
          <p className="font-['Lora',Georgia,serif] text-[15px] font-normal text-slate-700 mb-7 leading-relaxed">
            Your signed-in account ({user.email}) does not have administrator permissions. You can review your own completed assessments under Assessment History.
          </p>
          <button
            type="button"
            onClick={onGoToMyAttempts}
            className="royal-btn-gold px-7 py-3 text-[15px] font-semibold rounded-xl transition-all duration-200 ease-out cursor-pointer"
          >
            Go to Assessment History
          </button>
        </div>
      </div>
    );
  }

  const handleConfirmDeleteAttempt = async () => {
    if (!attemptToDelete) return;
    const targetId = attemptToDelete.id;
    setIsDeleting(true);
    try {
      await deleteAttempt(targetId);
      setAttemptToDelete(null);
      if (selectedAttempt?.id === targetId) setSelectedAttempt(null);
      onNotify('Submission deleted. The candidate can now retake this assessment.', 'success');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to delete submission.',
        'error',
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleTogglePublished = async (quiz: Quiz) => {
    setTogglingQuizId(quiz.id);
    try {
      await toggleQuizPublished(quiz.id, !quiz.isPublished);
      onNotify(
        quiz.isPublished
          ? `"${quiz.title}" is now hidden from candidates.`
          : `"${quiz.title}" is now published in the Assessment Library.`,
        'success',
      );
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to update assessment status.',
        'error',
      );
    } finally {
      setTogglingQuizId(null);
    }
  };

  const handleConfirmDeleteQuiz = async () => {
    if (!quizToDelete) return;
    const targetTitle = quizToDelete.title;
    setIsDeleting(true);
    try {
      await deleteQuiz(quizToDelete.id);
      setQuizToDelete(null);
      onNotify(`Assessment "${targetTitle}" permanently deleted.`, 'success');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to delete assessment.',
        'error',
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const openNewQuizBuilder = () => {
    setEditingQuiz(null);
    setBuilderOpen(true);
  };

  const openEditQuizBuilder = (quiz: Quiz) => {
    setEditingQuiz(quiz);
    setBuilderOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const manualPct = kpis.total > 0 ? Math.round((kpis.manualCount / kpis.total) * 100) : 0;
  const timeUpPct = kpis.total > 0 ? Math.round((kpis.timeUpCount / kpis.total) * 100) : 0;
  const tabSwitchedPct =
    kpis.total > 0 ? Math.round((kpis.tabSwitchedCount / kpis.total) * 100) : 0;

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
            <p className="font-['Poppins',sans-serif] text-[12.5px] font-bold uppercase tracking-[0.12em] text-[#F5DEB3] mb-2">
              Instructor Console
            </p>
            <h1 className="font-['Times_New_Roman',Times,serif] text-3xl sm:text-[42px] font-bold tracking-tight text-white">
              Admin Dashboard
            </h1>
            <p className="font-['Lora',Georgia,serif] text-[16px] font-normal text-slate-200 mt-1.5 leading-relaxed">
              Review candidate performance, answer reports, submission statuses, and the Assessment Library.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#0B1120]/70 rounded-xl border border-white/15">
            <button
              type="button"
              onClick={() => setActiveTab('results')}
              className={`px-4.5 py-2 text-[14px] font-semibold rounded-lg transition-all duration-200 ease-out active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'results'
                  ? 'bg-[#D4AF37] text-[#0B1120] shadow-sm'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              Results & Reports
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('quizzes')}
              className={`px-4.5 py-2 text-[14px] font-semibold rounded-lg transition-all duration-200 ease-out active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'quizzes'
                  ? 'bg-[#D4AF37] text-[#0B1120] shadow-sm'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              Manage Assessments
            </button>
          </div>
        </div>
      </div>

      {activeTab === 'results' ? (
        <>
          {/* Summary KPI strip */}
          <div className="font-['Poppins',sans-serif] grid grid-cols-2 lg:grid-cols-4 royal-glass rounded-2xl divide-y lg:divide-y-0 lg:divide-x divide-slate-300/80 mb-5 overflow-hidden">
            <div className="p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2 mb-2">
                <p className="text-[12px] font-bold uppercase tracking-[0.05em] text-slate-700">
                  Total Submissions
                </p>
                <span className="w-8 h-8 rounded-lg bg-blue-100 border border-blue-200 text-blue-700 flex items-center justify-center shrink-0">
                  <ClipboardList className="w-4 h-4" aria-hidden="true" />
                </span>
              </div>
              <p className="text-[32px] font-numeric font-extrabold text-[#1D4ED8] leading-tight">
                {kpis.total}
              </p>
              <p className="text-[13px] font-numeric font-semibold text-slate-700 mt-1">
                Avg {kpis.avgPct}% · {kpis.passCount} passed
              </p>
            </div>
            <div className="p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2 mb-2">
                <p className="text-[12px] font-bold uppercase tracking-[0.05em] text-slate-700">
                  Manual Submissions
                </p>
                <span className="w-8 h-8 rounded-lg bg-emerald-100 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                </span>
              </div>
              <p className="text-[32px] font-numeric font-extrabold text-[#059669] leading-tight">
                {kpis.manualCount}
              </p>
              <p className="text-[13px] font-semibold text-slate-700 mt-1">Completed normally</p>
            </div>
            <div className="p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2 mb-2">
                <p className="text-[12px] font-bold uppercase tracking-[0.05em] text-slate-700">
                  Tab Switched
                </p>
                <span className="w-8 h-8 rounded-lg bg-rose-100 border border-rose-200 text-rose-700 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                </span>
              </div>
              <p className="text-[32px] font-numeric font-extrabold text-[#E11D48] leading-tight">
                {kpis.tabSwitchedCount}
              </p>
              <p className="text-[13px] font-semibold text-slate-700 mt-1">Auto-submitted</p>
            </div>
            <div className="p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2 mb-2">
                <p className="text-[12px] font-bold uppercase tracking-[0.05em] text-slate-700">
                  Time Expired
                </p>
                <span className="w-8 h-8 rounded-lg bg-amber-100 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4" aria-hidden="true" />
                </span>
              </div>
              <p className="text-[32px] font-numeric font-extrabold text-[#B45309] leading-tight">
                {kpis.timeUpCount}
              </p>
              <p className="text-[13px] font-semibold text-slate-700 mt-1">Submitted at limit</p>
            </div>
          </div>

          {/* Live Data Visualization: Submission Integrity Breakdown & Pass Rate */}
          {kpis.total > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-7">
              <div className="royal-glass rounded-2xl p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3 mb-3.5">
                  <h2 className="font-['Times_New_Roman',Times,serif] text-[20px] font-bold tracking-tight text-slate-950">
                    Submission Breakdown
                  </h2>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-[#EEF2FF] border border-[#C7D2FE] text-[12.5px] font-numeric font-bold text-[#3730A3]">
                    {kpis.total} total
                  </span>
                </div>
                <div className="h-3.5 w-full rounded-full bg-slate-200/80 overflow-hidden flex border border-slate-300 mb-4">
                  {kpis.manualCount > 0 && (
                    <div
                      className="h-full bg-[#059669] transition-all duration-300"
                      style={{ width: `${manualPct}%` }}
                      title={`Manual: ${kpis.manualCount} (${manualPct}%)`}
                    />
                  )}
                  {kpis.timeUpCount > 0 && (
                    <div
                      className="h-full bg-[#D97706] transition-all duration-300"
                      style={{ width: `${timeUpPct}%` }}
                      title={`Time Expired: ${kpis.timeUpCount} (${timeUpPct}%)`}
                    />
                  )}
                  {kpis.tabSwitchedCount > 0 && (
                    <div
                      className="h-full bg-[#E11D48] transition-all duration-300"
                      style={{ width: `${tabSwitchedPct}%` }}
                      title={`Tab Switched: ${kpis.tabSwitchedCount} (${tabSwitchedPct}%)`}
                    />
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] font-semibold text-slate-700">
                  <span className="inline-flex items-center gap-2 tabular-nums">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#059669]" aria-hidden="true" />
                    Manual <strong className="font-bold text-slate-900">{manualPct}%</strong>
                  </span>
                  <span className="inline-flex items-center gap-2 tabular-nums">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#D97706]" aria-hidden="true" />
                    Time Expired <strong className="font-bold text-slate-900">{timeUpPct}%</strong>
                  </span>
                  <span className="inline-flex items-center gap-2 tabular-nums">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#E11D48]" aria-hidden="true" />
                    Tab Switched <strong className="font-bold text-slate-900">{tabSwitchedPct}%</strong>
                  </span>
                </div>
              </div>

              <div className="royal-glass rounded-2xl p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3 mb-3.5">
                  <h2 className="font-['Times_New_Roman',Times,serif] text-[20px] font-bold tracking-tight text-slate-950">
                    Performance Overview
                  </h2>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-amber-100 border border-amber-300 text-[12.5px] font-numeric text-amber-900 font-bold">
                    Pass mark: 50%
                  </span>
                </div>
                <div className="space-y-3.5">
                  <div>
                    <div className="flex items-center justify-between text-[13px] mb-1.5">
                      <span className="font-semibold text-slate-700">Average Score</span>
                      <span className="font-numeric font-extrabold text-[#1D4ED8]">
                        {kpis.avgPct}%
                      </span>
                    </div>
                    <div className="h-3 w-full rounded-full bg-slate-200/80 overflow-hidden border border-slate-300">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#D4AF37] transition-all duration-300"
                        style={{ width: `${kpis.avgPct}%` }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-[13px] mb-1.5">
                      <span className="font-semibold text-slate-700">Pass Rate</span>
                      <span className="font-numeric font-extrabold text-[#059669]">
                        {kpis.passRate}% ({kpis.passCount}/{kpis.total})
                      </span>
                    </div>
                    <div className="h-3 w-full rounded-full bg-slate-200/80 overflow-hidden border border-slate-300">
                      <div
                        className="h-full rounded-full bg-[#059669] transition-all duration-300"
                        style={{ width: `${kpis.passRate}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Search, filters & Export CSV */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-5">
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto] gap-3 flex-1 max-w-3xl">
              <div className="relative">
                <Search
                  className="w-4.5 h-4.5 text-slate-600 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by Roll No or Candidate Name..."
                  className="w-full pl-11 pr-4 py-2.5 text-[14.5px] font-medium rounded-xl bg-white/95 border border-slate-300 text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40 focus:border-[#D4AF37] transition-all"
                />
              </div>

              <select
                value={quizFilter}
                onChange={(e) => setQuizFilter(e.target.value)}
                aria-label="Filter by assessment"
                className="px-4 py-2.5 text-[14px] font-semibold rounded-xl bg-white/95 border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40 focus:border-[#D4AF37] transition-all"
              >
                <option value="all">All Assessments</option>
                {quizzes.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.title}
                  </option>
                ))}
              </select>

              <select
                value={reasonFilter}
                onChange={(e) => setReasonFilter(e.target.value as ReasonFilter)}
                aria-label="Filter by submission status"
                className="px-4 py-2.5 text-[14px] font-semibold rounded-xl bg-white/95 border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40 focus:border-[#D4AF37] transition-all"
              >
                <option value="all">All Statuses</option>
                <option value="manual">Manual</option>
                <option value="time_up">Time Up</option>
                <option value="tab_switched_or_minimized">Tab Switched</option>
              </select>
            </div>

            <button
              type="button"
              disabled={filteredAttempts.length === 0}
              onClick={() => exportAttemptsToCsv(filteredAttempts)}
              className="royal-btn-gold inline-flex items-center justify-center gap-2 px-5 py-2.5 text-[14px] font-semibold rounded-xl transition-all duration-200 ease-out cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              Export CSV Report
            </button>
          </div>

          {/* Results Table */}
          <div className="royal-glass rounded-2xl overflow-hidden">
            {isLoadingAttempts ? (
              <div className="p-6 space-y-3">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-12 bg-[#F1F5F9] rounded-lg animate-pulse" />
                ))}
              </div>
            ) : filteredAttempts.length === 0 ? (
              <div className="px-6 py-16 text-center">
                <h2 className="font-['Times_New_Roman',Times,serif] text-2xl font-bold tracking-tight text-slate-950 mb-1.5">
                  No Matching Submissions
                </h2>
                <p className="font-['Lora',Georgia,serif] text-[15px] font-normal text-slate-700">
                  {attempts.length === 0
                    ? 'Submitted and automatically submitted assessments will appear here live.'
                    : 'Try clearing your search query or filters to view more submissions.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto font-['Poppins',sans-serif]">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gradient-to-r from-[#0B1120] via-[#172554] to-[#172554] border-b-2 border-[#D4AF37]/60 text-[12px] font-bold uppercase tracking-[0.05em] text-[#F5DEB3]">
                      <th className="py-3.5 px-4 whitespace-nowrap">Roll No</th>
                      <th className="py-3.5 px-4 whitespace-nowrap">Candidate</th>
                      <th className="py-3.5 px-4 whitespace-nowrap">Assessment</th>
                      <th className="py-3.5 px-4 text-right whitespace-nowrap">Score</th>
                      <th className="py-3.5 px-4 text-right whitespace-nowrap">Percentage</th>
                      <th className="py-3.5 px-4 text-right whitespace-nowrap">Time Taken</th>
                      <th className="py-3.5 px-4 whitespace-nowrap">Status</th>
                      <th className="py-3.5 px-4 whitespace-nowrap">Date & Time</th>
                      <th className="py-3.5 px-4 text-right whitespace-nowrap">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-[14.5px]">
                    {filteredAttempts.map((attempt) => {
                      const passed = isPassingPercentage(attempt.percentage);
                      return (
                        <tr
                          key={attempt.id}
                          className="odd:bg-slate-50/90 even:bg-blue-50/55 hover:bg-blue-100/70 transition-colors"
                        >
                          <td className="py-4 px-4 font-numeric font-bold text-slate-900 whitespace-nowrap">
                            {attempt.rollNumber || 'N/A'}
                          </td>
                          <td className="py-4 px-4">
                            <p className="font-bold text-slate-950 whitespace-nowrap">
                              {attempt.studentName}
                            </p>
                            <p className="text-[12.5px] font-medium text-slate-700 whitespace-nowrap">
                              {attempt.studentEmail}
                            </p>
                          </td>
                          <td className="py-4 px-4">
                            <p className="font-bold text-slate-950 whitespace-nowrap">
                              {attempt.quizTitle}
                            </p>
                            <span className="inline-flex items-center mt-1 px-2 py-0.5 rounded-md bg-[#EEF2FF] border border-[#C7D2FE] text-[12px] font-bold text-[#3730A3] whitespace-nowrap">
                              {attempt.quizSubject}
                            </span>
                          </td>
                          <td className="py-4 px-4 text-right font-numeric font-bold text-slate-900 whitespace-nowrap">
                            {attempt.score}/{attempt.totalQuestions}
                          </td>
                          <td className="py-4 px-4 text-right whitespace-nowrap">
                            <span className="font-numeric font-extrabold text-[#1D4ED8]">
                              {attempt.percentage}%
                            </span>
                            <span
                              className={`block text-[12px] font-bold ${
                                passed ? 'text-[#059669]' : 'text-[#E11D48]'
                              }`}
                            >
                              {passed ? 'Pass' : 'Fail'}
                            </span>
                          </td>
                          <td className="py-4 px-4 text-right font-numeric font-semibold text-slate-800 whitespace-nowrap">
                            {formatDuration(attempt.timeSpentSeconds)}
                          </td>
                          <td className="py-4 px-4">
                            <SubmissionStatus reason={attempt.submittedReason} showCode={false} />
                          </td>
                          <td className="py-4 px-4 font-numeric text-[13.5px] font-medium text-slate-800 whitespace-nowrap">
                            {formatTimestamp(
                              attempt.submittedAt,
                              attempt.startedAtMs + attempt.timeSpentSeconds * 1000,
                            )}
                          </td>
                          <td className="py-4 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedAttempt(attempt)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[13px] font-semibold text-[#1D4ED8] bg-[#EEF2FF] border border-[#BFDBFE] rounded-lg hover:bg-[#1D4ED8] hover:text-white hover:border-[#1D4ED8] active:scale-[0.98] transition-all duration-200 ease-out cursor-pointer whitespace-nowrap"
                              >
                                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                                View Sheet
                              </button>
                              <button
                                type="button"
                                onClick={() => setAttemptToDelete(attempt)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[13px] font-semibold text-[#E11D48] bg-[#FFF1F2] border border-[#FECDD3] rounded-lg hover:bg-[#E11D48] hover:text-white hover:border-[#E11D48] active:scale-[0.98] transition-all duration-200 ease-out cursor-pointer whitespace-nowrap"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-['Lora',Georgia,serif] text-[15.5px] font-normal text-slate-700">
              Create timed multiple-choice assessments, upload CSV question banks, or manage visibility.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={isSeeding}
                onClick={onSeedSampleQuizzes}
                className="px-4.5 py-2.5 text-[14px] font-bold text-slate-900 bg-white/95 border border-slate-300 rounded-xl hover:bg-slate-50 hover:border-slate-400 active:scale-[0.98] transition-all duration-200 ease-out cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                {isSeeding ? 'Publishing samples...' : 'Publish Sample Assessments'}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (builderOpen && !editingQuiz) {
                    setBuilderOpen(false);
                  } else {
                    openNewQuizBuilder();
                  }
                }}
                className="royal-btn-gold inline-flex items-center gap-1.5 px-5 py-2.5 text-[14px] font-semibold rounded-xl transition-all duration-200 ease-out cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4.5 h-4.5" aria-hidden="true" />
                {builderOpen && !editingQuiz ? 'Close Builder' : 'Create Assessment'}
              </button>
            </div>
          </div>

          {builderOpen && (
            <QuizBuilder
              key={editingQuiz ? editingQuiz.id : 'new_quiz'}
              adminUid={user.uid}
              editingQuiz={editingQuiz}
              onCancel={() => {
                setBuilderOpen(false);
                setEditingQuiz(null);
              }}
              onSaved={(msg) => {
                setBuilderOpen(false);
                setEditingQuiz(null);
                onNotify(msg, 'success');
              }}
              onError={(msg) => onNotify(msg, 'error')}
            />
          )}

          <div className="royal-glass rounded-2xl overflow-hidden">
            {isLoadingQuizzes ? (
              <div className="p-6 space-y-3">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-12 bg-[#F1F5F9] rounded-lg animate-pulse" />
                ))}
              </div>
            ) : quizzes.length === 0 ? (
              <div className="px-6 py-16 text-center">
                <h2 className="font-['Times_New_Roman',Times,serif] text-2xl font-bold tracking-tight text-slate-950 mb-1.5">
                  No Assessments Created Yet
                </h2>
                <p className="font-['Lora',Georgia,serif] text-[15px] font-normal text-slate-700 mb-6">
                  Publish sample assessments or create a new examination above.
                </p>
                <button
                  type="button"
                  disabled={isSeeding}
                  onClick={onSeedSampleQuizzes}
                  className="royal-btn-gold px-6 py-2.5 text-[14.5px] font-bold rounded-xl transition-all duration-200 ease-out cursor-pointer disabled:opacity-60"
                >
                  {isSeeding ? 'Publishing...' : 'Publish Sample Assessments'}
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {quizzes.map((quiz) => (
                  <div
                    key={quiz.id}
                    className="p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 odd:bg-slate-50/90 even:bg-blue-50/55 hover:bg-blue-100/65 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[13px] text-slate-700 font-semibold mb-1.5">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#EEF2FF] border border-[#C7D2FE] text-[12px] font-bold text-[#3730A3]">
                          {quiz.subject}
                        </span>
                        <span aria-hidden="true" className="text-slate-400">·</span>
                        <span className="tabular-nums">{quiz.questions.length} Questions</span>
                        <span aria-hidden="true" className="text-slate-400">·</span>
                        <span className="tabular-nums">
                          {formatMinutesLabel(quiz.durationSeconds)}
                        </span>
                        <span aria-hidden="true" className="text-slate-400">·</span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[12px] font-bold ${
                            quiz.isPublished
                              ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#059669]'
                              : 'bg-slate-200/80 border-slate-400 text-slate-800'
                          }`}
                        >
                          {quiz.isPublished ? (
                            <>
                              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                              Published
                            </>
                          ) : (
                            <>
                              <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                              Draft
                            </>
                          )}
                        </span>
                      </div>
                      <h3 className="font-['Times_New_Roman',Times,serif] text-[20px] font-bold tracking-tight text-slate-950">
                        {quiz.title}
                      </h3>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditQuizBuilder(quiz)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13.5px] font-semibold text-[#1D4ED8] bg-[#EEF2FF] border border-[#BFDBFE] rounded-xl hover:bg-[#1D4ED8] hover:text-white hover:border-[#1D4ED8] active:scale-[0.98] transition-all duration-200 ease-out cursor-pointer whitespace-nowrap"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        Edit
                      </button>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={quiz.isPublished}
                        disabled={togglingQuizId === quiz.id}
                        onClick={() => void handleTogglePublished(quiz)}
                        className={`inline-flex items-center gap-2 px-3.5 py-2 text-[13.5px] font-semibold rounded-xl border transition-all duration-200 ease-out active:scale-[0.98] cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                          quiz.isPublished
                            ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#059669] hover:bg-[#D1FAE5]'
                            : 'bg-white border-[#CBD5E1] text-[#172033] hover:bg-[#F1F5F9]'
                        }`}
                      >
                        <span
                          className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                            quiz.isPublished ? 'bg-[#059669]' : 'bg-slate-300'
                          }`}
                          aria-hidden="true"
                        >
                          <span
                            className={`inline-block h-3 w-3 rounded-full bg-white transition-transform ${
                              quiz.isPublished ? 'translate-x-3.5' : 'translate-x-0.5'
                            }`}
                          />
                        </span>
                        {togglingQuizId === quiz.id
                          ? 'Updating...'
                          : quiz.isPublished
                            ? 'Unpublish'
                            : 'Publish'}
                      </button>

                      <button
                        type="button"
                        onClick={() => setQuizToDelete(quiz)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13.5px] font-semibold text-[#E11D48] bg-[#FFF1F2] border border-[#FECDD3] rounded-xl hover:bg-[#E11D48] hover:text-white hover:border-[#E11D48] active:scale-[0.98] transition-all duration-200 ease-out cursor-pointer whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {selectedAttempt && (
        <AttemptDetailModal
          attempt={selectedAttempt}
          quiz={quizzesById[selectedAttempt.quizId]}
          onClose={() => setSelectedAttempt(null)}
        />
      )}

      {quizToDelete && (
        <ConfirmDialog
          title="Delete assessment permanently?"
          description="This action permanently removes this assessment and hides it from all candidates. Existing submission records remain in Results & Reports, though question sheets will no longer be available."
          detail={`${quizToDelete.title} · ${quizToDelete.subject} (${quizToDelete.questions.length} questions)`}
          confirmLabel="Delete Assessment"
          isBusy={isDeleting}
          onConfirm={() => void handleConfirmDeleteQuiz()}
          onCancel={() => setQuizToDelete(null)}
        />
      )}

      {attemptToDelete && (
        <ConfirmDialog
          title="Delete candidate submission?"
          description="This permanently removes this record from Results & Reports so the candidate can retake the assessment if needed."
          detail={`Roll No: ${attemptToDelete.rollNumber || 'N/A'} · ${attemptToDelete.studentName} — ${attemptToDelete.quizTitle} (${attemptToDelete.score}/${attemptToDelete.totalQuestions})`}
          confirmLabel="Delete Submission"
          isBusy={isDeleting}
          onConfirm={() => void handleConfirmDeleteAttempt()}
          onCancel={() => setAttemptToDelete(null)}
        />
      )}
    </div>
  );
}
