import { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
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
    const avgPct =
      total > 0
        ? Math.round(attempts.reduce((sum, a) => sum + a.percentage, 0) / total)
        : 0;
    return { total, manualCount, tabSwitchedCount, timeUpCount, passCount, avgPct };
  }, [attempts]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-20 text-center">
        <div className="bg-white border border-slate-200 rounded-xl p-8">
          <Lock className="w-6 h-6 text-slate-500 mx-auto mb-3" aria-hidden="true" />
          <h1 className="text-xl font-bold text-slate-900 mb-2">
            Teacher / Admin sign-in required
          </h1>
          <p className="text-sm text-slate-600 mb-6">
            Sign in with an authorized administrator Google account to view student results, marked MCQ sheets, and submission statuses.
          </p>
          <button
            type="button"
            disabled={isSigningIn}
            onClick={onSignIn}
            className="px-5 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60"
          >
            {isSigningIn ? 'Signing in...' : 'Sign in with Google'}
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-20 text-center">
        <div className="bg-white border border-slate-200 rounded-xl p-8">
          <Lock className="w-6 h-6 text-slate-500 mx-auto mb-3" aria-hidden="true" />
          <h1 className="text-xl font-bold text-slate-900 mb-2">
            Administrator access restricted
          </h1>
          <p className="text-sm text-slate-600 mb-6 leading-relaxed">
            Your signed-in account ({user.email}) does not have administrator permissions to view other students' records. You can review your own marked MCQ sheets under My Attempts.
          </p>
          <button
            type="button"
            onClick={onGoToMyAttempts}
            className="px-5 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Go to My Attempts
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
      onNotify('Submission deleted. The student can now retake this quiz.', 'success');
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
          ? `"${quiz.title}" is now hidden from students.`
          : `"${quiz.title}" is now published to students.`,
        'success',
      );
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to update quiz status.',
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
      onNotify(`Quiz "${targetTitle}" permanently deleted.`, 'success');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to delete quiz.',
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

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      {/* Header row */}
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Admin Dashboard
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Review student scores, marked MCQ sheets, submission statuses, and published quizzes.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200/80">
          <button
            type="button"
            onClick={() => setActiveTab('results')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'results'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Results & Submissions
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('quizzes')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'quizzes'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Manage Quizzes
          </button>
        </div>
      </div>

      {activeTab === 'results' ? (
        <>
          {/* Summary KPI strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 mb-6">
            <div className="p-4 sm:p-5">
              <p className="text-xs text-slate-500 mb-1">Total submissions</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                {kpis.total}
              </p>
              <p className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                Avg {kpis.avgPct}% · {kpis.passCount} passed
              </p>
            </div>
            <div className="p-4 sm:p-5">
              <p className="text-xs text-slate-500 mb-1">Manual</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700">
                {kpis.manualCount}
              </p>
              <p className="text-xs font-mono text-slate-500 mt-0.5">manual</p>
            </div>
            <div className="p-4 sm:p-5">
              <p className="text-xs text-slate-500 mb-1">Tab switched</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-red-700">
                {kpis.tabSwitchedCount}
              </p>
              <p className="text-xs font-mono text-slate-500 mt-0.5">
                tab_switched_or_minimized
              </p>
            </div>
            <div className="p-4 sm:p-5">
              <p className="text-xs text-slate-500 mb-1">Time up</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-amber-700">
                {kpis.timeUpCount}
              </p>
              <p className="text-xs font-mono text-slate-500 mt-0.5">time_up</p>
            </div>
          </div>

          {/* Search, filters & Export CSV */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-4">
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto] gap-2.5 flex-1 max-w-3xl">
              <div className="relative">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by Roll No or Student Name..."
                  className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                />
              </div>

              <select
                value={quizFilter}
                onChange={(e) => setQuizFilter(e.target.value)}
                aria-label="Filter by quiz"
                className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="all">All Quizzes</option>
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
                className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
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
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              Export to Excel (CSV)
            </button>
          </div>

          {/* Results Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {isLoadingAttempts ? (
              <div className="p-6 space-y-3">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-12 bg-slate-100 rounded animate-pulse" />
                ))}
              </div>
            ) : filteredAttempts.length === 0 ? (
              <div className="px-6 py-16 text-center">
                <h2 className="text-base font-semibold text-slate-900 mb-1">
                  No matching submissions
                </h2>
                <p className="text-sm text-slate-600">
                  {attempts.length === 0
                    ? 'When students submit or trigger auto-submit on a quiz, results will appear here live.'
                    : 'Try clearing your search text or filter dropdowns to view more submissions.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600">
                      <th className="py-3 px-4 whitespace-nowrap">Roll No</th>
                      <th className="py-3 px-4 whitespace-nowrap">Student Name</th>
                      <th className="py-3 px-4 whitespace-nowrap">Quiz Title</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Score</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Percentage</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Time Taken</th>
                      <th className="py-3 px-4 whitespace-nowrap">Submission Status</th>
                      <th className="py-3 px-4 whitespace-nowrap">Date/Time</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {filteredAttempts.map((attempt) => {
                      const passed = isPassingPercentage(attempt.percentage);
                      return (
                        <tr
                          key={attempt.id}
                          className="hover:bg-slate-50/80 transition-colors"
                        >
                          <td className="py-3.5 px-4 font-mono text-xs font-medium text-slate-900 whitespace-nowrap">
                            {attempt.rollNumber || 'N/A'}
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="font-medium text-slate-900 whitespace-nowrap">
                              {attempt.studentName}
                            </p>
                            <p className="text-xs text-slate-500 whitespace-nowrap">
                              {attempt.studentEmail}
                            </p>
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
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <span className="font-mono tabular-nums font-medium text-slate-900">
                              {attempt.percentage}%
                            </span>
                            <span
                              className={`block text-[11px] font-medium ${
                                passed ? 'text-emerald-700' : 'text-red-700'
                              }`}
                            >
                              {passed ? 'Pass' : 'Fail'}
                            </span>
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
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedAttempt(attempt)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                              >
                                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                                View Sheet
                              </button>
                              <button
                                type="button"
                                onClick={() => setAttemptToDelete(attempt)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 transition-colors cursor-pointer whitespace-nowrap"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                Delete Submission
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
            <p className="text-sm text-slate-600">
              Create timed multiple-choice assessments or publish the sample quiz set.
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={isSeeding}
                onClick={onSeedSampleQuizzes}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                {isSeeding ? 'Publishing samples...' : 'Publish Sample Quizzes'}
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
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                {builderOpen && !editingQuiz ? 'Close Builder' : 'Create Quiz Pack'}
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

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {isLoadingQuizzes ? (
              <div className="p-6 space-y-3">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-12 bg-slate-100 rounded animate-pulse" />
                ))}
              </div>
            ) : quizzes.length === 0 ? (
              <div className="px-6 py-16 text-center">
                <h2 className="text-base font-semibold text-slate-900 mb-1">
                  No quizzes created yet
                </h2>
                <p className="text-sm text-slate-600 mb-5">
                  Publish the 3 sample quizzes or build a new assessment above.
                </p>
                <button
                  type="button"
                  disabled={isSeeding}
                  onClick={onSeedSampleQuizzes}
                  className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isSeeding ? 'Publishing...' : 'Publish Sample Quizzes'}
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {quizzes.map((quiz) => (
                  <div
                    key={quiz.id}
                    className="p-5 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                        <span>{quiz.subject}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{quiz.questions.length} Questions</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {formatMinutesLabel(quiz.durationSeconds)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`inline-flex items-center gap-1 font-medium ${
                            quiz.isPublished ? 'text-emerald-700' : 'text-slate-500'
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
                              Hidden (Draft)
                            </>
                          )}
                        </span>
                      </div>
                      <h3 className="text-base font-semibold text-slate-900">
                        {quiz.title}
                      </h3>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditQuizBuilder(quiz)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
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
                        className={`inline-flex items-center gap-2.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                          quiz.isPublished
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span
                          className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                            quiz.isPublished ? 'bg-emerald-600' : 'bg-slate-300'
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
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 transition-colors cursor-pointer whitespace-nowrap"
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
          title="Delete quiz permanently?"
          description="This action permanently removes this quiz from Firestore and hides it from all students. Existing submission records remain in Results & Submissions, but question sheets for this quiz will no longer be available."
          detail={`${quizToDelete.title} · ${quizToDelete.subject} (${quizToDelete.questions.length} questions)`}
          confirmLabel="Delete Quiz"
          isBusy={isDeleting}
          onConfirm={() => void handleConfirmDeleteQuiz()}
          onCancel={() => setQuizToDelete(null)}
        />
      )}

      {attemptToDelete && (
        <ConfirmDialog
          title="Delete student submission?"
          description="This permanently removes this attempt record from Results & Submissions so the student can retake the quiz if needed."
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
