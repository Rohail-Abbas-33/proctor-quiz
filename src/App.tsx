/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { MyAttemptsView } from './components/MyAttemptsView';
import { QuizCatalog } from './components/QuizCatalog';
import { QuizRunner } from './components/QuizRunner';
import { auth, googleProvider, isAdminEmail } from './firebase';
import {
  checkIsAdminInFirestore,
  flushPendingSubmissions,
  seedSampleQuizzes,
  subscribeAllAttempts,
  subscribeAllQuizzes,
  subscribePublishedQuizzes,
  subscribeStudentAttempts,
} from './services/quizService';
import type { AppView, Quiz, QuizAttempt } from './types';

function AppShell() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const [activeView, setActiveView] = useState<AppView>('catalog');
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);

  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [isLoadingQuizzes, setIsLoadingQuizzes] = useState(false);
  const [myAttempts, setMyAttempts] = useState<QuizAttempt[]>([]);
  const [isLoadingMyAttempts, setIsLoadingMyAttempts] = useState(false);
  const [allAttempts, setAllAttempts] = useState<QuizAttempt[]>([]);
  const [isLoadingAllAttempts, setIsLoadingAllAttempts] = useState(false);

  const [isSeeding, setIsSeeding] = useState(false);
  const [notice, setNotice] = useState<{
    message: string;
    tone: 'success' | 'error';
  } | null>(null);

  const showNotice = useCallback((message: string, tone: 'success' | 'error') => {
    setNotice({ message, tone });
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(t);
  }, [notice]);

  // Auth listener + admin check + flush any pending pagehide submission backups
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setIsAdmin(false);
        setQuizzes([]);
        setMyAttempts([]);
        setAllAttempts([]);
        setActiveQuiz(null);
        setAuthReady(true);
        return;
      }

      const isPrimaryAdmin =
        nextUser.emailVerified && isAdminEmail(nextUser.email);

      void (async () => {
        const dbAdmin = isPrimaryAdmin
          ? true
          : await checkIsAdminInFirestore(nextUser.uid);
        setIsAdmin(dbAdmin);
        setAuthReady(true);

        const flushed = await flushPendingSubmissions(nextUser.uid);
        if (flushed > 0) {
          showNotice(
            `Recovered and saved ${flushed} auto-submitted attempt${flushed === 1 ? '' : 's'} from a previous session.`,
            'success',
          );
        }
      })();
    });

    return unsubscribe;
  }, [showNotice]);

  // Subscribe to quizzes once auth is ready
  useEffect(() => {
    if (!authReady || !user) return;
    setIsLoadingQuizzes(true);
    const unsubscribe = isAdmin
      ? subscribeAllQuizzes(
          (items) => {
            setQuizzes(items);
            setIsLoadingQuizzes(false);
          },
          (err) => {
            setIsLoadingQuizzes(false);
            showNotice(err.message, 'error');
          },
        )
      : subscribePublishedQuizzes(
          (items) => {
            setQuizzes(items);
            setIsLoadingQuizzes(false);
          },
          (err) => {
            setIsLoadingQuizzes(false);
            showNotice(err.message, 'error');
          },
        );
    return unsubscribe;
  }, [authReady, user, isAdmin, showNotice]);

  // Subscribe to student's own attempts
  useEffect(() => {
    if (!authReady || !user) return;
    setIsLoadingMyAttempts(true);
    const unsubscribe = subscribeStudentAttempts(
      user.uid,
      (items) => {
        setMyAttempts(items);
        setIsLoadingMyAttempts(false);
      },
      (err) => {
        setIsLoadingMyAttempts(false);
        showNotice(err.message, 'error');
      },
    );
    return unsubscribe;
  }, [authReady, user, showNotice]);

  // Subscribe to all attempts when admin
  useEffect(() => {
    if (!authReady || !user || !isAdmin) return;
    setIsLoadingAllAttempts(true);
    const unsubscribe = subscribeAllAttempts(
      (items) => {
        setAllAttempts(items);
        setIsLoadingAllAttempts(false);
      },
      (err) => {
        setIsLoadingAllAttempts(false);
        showNotice(err.message, 'error');
      },
    );
    return unsubscribe;
  }, [authReady, user, isAdmin, showNotice]);

  const publishedQuizzes = useMemo(
    () => quizzes.filter((q) => q.isPublished),
    [quizzes],
  );

  const quizzesById = useMemo(() => {
    const map: Record<string, Quiz> = {};
    for (const q of quizzes) map[q.id] = q;
    return map;
  }, [quizzes]);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : 'Unable to complete sign-in.';
      if (!msg.includes('popup-closed-by-user')) {
        showNotice(msg, 'error');
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setActiveQuiz(null);
      setActiveView('catalog');
    } catch (error) {
      showNotice(
        error instanceof Error ? error.message : 'Unable to sign out.',
        'error',
      );
    }
  };

  const handleSeedSampleQuizzes = async () => {
    if (!user || !isAdmin) return;
    setIsSeeding(true);
    try {
      const count = await seedSampleQuizzes(user.uid);
      if (count > 0) {
        showNotice(`Published ${count} sample quizzes.`, 'success');
      } else {
        showNotice('Sample quizzes are already published.', 'success');
      }
    } catch (error) {
      showNotice(
        error instanceof Error ? error.message : 'Could not publish sample quizzes.',
        'error',
      );
    } finally {
      setIsSeeding(false);
    }
  };

  const handleNavigate = (view: AppView) => {
    setActiveQuiz(null);
    setActiveView(view);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Header
        user={user}
        activeView={activeView}
        onNavigate={handleNavigate}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
        isSigningIn={isSigningIn}
        quizLocked={Boolean(activeQuiz)}
      />

      {notice && (
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-4">
          <div
            role="status"
            className={`flex items-start justify-between gap-3 px-4 py-3 rounded-lg border text-sm ${
              notice.tone === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {notice.tone === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <p className="break-words">{notice.message}</p>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss notification"
              className="opacity-70 hover:opacity-100 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {!authReady ? (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
            <div className="h-8 w-48 bg-slate-200 rounded animate-pulse mb-4" />
            <div className="h-4 w-80 bg-slate-200 rounded animate-pulse" />
          </div>
        ) : activeQuiz && user ? (
          <QuizRunner
            quiz={activeQuiz}
            user={user}
            onExit={() => setActiveQuiz(null)}
            onViewMyAttempts={() => {
              setActiveQuiz(null);
              setActiveView('my-attempts');
            }}
          />
        ) : activeView === 'admin' ? (
          <AdminDashboard
            user={user}
            isAdmin={isAdmin}
            quizzes={quizzes}
            attempts={allAttempts}
            isLoadingQuizzes={isLoadingQuizzes}
            isLoadingAttempts={isLoadingAllAttempts}
            isSeeding={isSeeding}
            isSigningIn={isSigningIn}
            onSignIn={() => void handleSignIn()}
            onSeedSampleQuizzes={() => void handleSeedSampleQuizzes()}
            onGoToMyAttempts={() => setActiveView('my-attempts')}
            onNotify={showNotice}
          />
        ) : activeView === 'my-attempts' ? (
          user ? (
            <MyAttemptsView
              attempts={myAttempts}
              quizzesById={quizzesById}
              isLoading={isLoadingMyAttempts}
              onGoToAssessments={() => setActiveView('catalog')}
            />
          ) : (
            <div className="max-w-xl mx-auto px-4 sm:px-6 py-20 text-center">
              <div className="bg-white border border-slate-200 rounded-xl p-8">
                <h1 className="text-xl font-bold text-slate-900 mb-2">
                  Sign in to view your attempts
                </h1>
                <p className="text-sm text-slate-600 mb-6">
                  Your saved quiz scores and submission statuses are linked to your Google account.
                </p>
                <button
                  type="button"
                  disabled={isSigningIn}
                  onClick={() => void handleSignIn()}
                  className="px-5 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isSigningIn ? 'Signing in...' : 'Sign in with Google'}
                </button>
              </div>
            </div>
          )
        ) : (
          <QuizCatalog
            user={user}
            isAdmin={isAdmin}
            quizzes={publishedQuizzes}
            isLoading={isLoadingQuizzes}
            isSeeding={isSeeding}
            isSigningIn={isSigningIn}
            onSignIn={() => void handleSignIn()}
            onStartQuiz={(quiz) => setActiveQuiz(quiz)}
            onSeedSampleQuizzes={() => void handleSeedSampleQuizzes()}
            onOpenAdmin={() => setActiveView('admin')}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>ProctorQuiz</span>
          <span>Monitored via Page Visibility API</span>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
