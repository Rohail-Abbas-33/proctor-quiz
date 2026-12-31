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
import { AuthCard } from './components/AuthCard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FallingQuizElements } from './components/FallingQuizElements';
import { Header } from './components/Header';
import { MyAttemptsView } from './components/MyAttemptsView';
import { QuizCatalog } from './components/QuizCatalog';
import { QuizRunner } from './components/QuizRunner';
import { auth, googleProvider, isAdminEmail } from './firebase';
import {
  checkIsAdminInFirestore,
  flushPendingSubmissions,
  getUserProfileName,
  seedSampleQuizzes,
  subscribeAllAttempts,
  subscribeAllQuizzes,
  subscribePublishedQuizzes,
  subscribeStudentAttempts,
} from './services/quizService';
import type { AppView, Quiz, QuizAttempt } from './types';

function AppShell() {
  const [user, setUser] = useState<User | null>(null);
  const [displayNameOverride, setDisplayNameOverride] = useState<string | null>(null);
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
  const [syncedAttemptIds, setSyncedAttemptIds] = useState<string[]>([]);
  const [notice, setNotice] = useState<{
    message: string;
    tone: 'success' | 'error';
  } | null>(null);

  const showNotice = useCallback((message: string, tone: 'success' | 'error') => {
    setNotice({ message, tone });
  }, []);

  const syncPendingAttempts = useCallback(
    async (uid: string) => {
      const { flushedCount, syncedIds } = await flushPendingSubmissions(uid);
      if (syncedIds.length > 0) {
        setSyncedAttemptIds((prev) => Array.from(new Set([...prev, ...syncedIds])));
      }
      if (flushedCount > 0) {
        showNotice(
          flushedCount === 1
            ? 'Back online — your saved attempt has been synced successfully.'
            : `Back online — ${flushedCount} saved attempts have been synced successfully.`,
          'success',
        );
      }
    },
    [showNotice],
  );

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
        setDisplayNameOverride(null);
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
        if (!nextUser.displayName) {
          const profileName = await getUserProfileName(nextUser.uid);
          if (profileName) setDisplayNameOverride(profileName);
        } else {
          setDisplayNameOverride(nextUser.displayName);
        }
        setIsAdmin(dbAdmin);
        setAuthReady(true);

        await syncPendingAttempts(nextUser.uid);
      })();
    });

    return unsubscribe;
  }, [syncPendingAttempts]);

  // Auto-sync any pendingSubmission as soon as internet connectivity returns
  useEffect(() => {
    if (!authReady || !user) return;
    const handleOnline = () => {
      void syncPendingAttempts(user.uid);
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [authReady, user, syncPendingAttempts]);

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
    <div className="min-h-screen flex flex-col relative">
      <Header
        user={user}
        displayNameOverride={displayNameOverride}
        activeView={activeView}
        onNavigate={handleNavigate}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
        isSigningIn={isSigningIn}
        quizLocked={Boolean(activeQuiz)}
      />

      {notice && (
        <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-4">
          <div
            role="status"
            className={`font-['Poppins',sans-serif] flex items-start justify-between gap-3 px-5 py-3.5 rounded-xl border text-[14.5px] font-medium shadow-sm ${
              notice.tone === 'success'
                ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                : 'bg-[#FFF1F2] border-[#FECDD3] text-[#9F1239]'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {notice.tone === 'success' ? (
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-[#059669]" aria-hidden="true" />
              ) : (
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-[#E11D48]" aria-hidden="true" />
              )}
              <p className="break-words leading-relaxed">{notice.message}</p>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss notification"
              className="p-1 rounded-lg opacity-70 hover:opacity-100 hover:bg-black/5 active:scale-95 transition-all duration-200 ease-out cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <main className="relative z-10 flex-1">
        {!authReady ? (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
            <div className="h-8 w-52 bg-slate-200/80 rounded-lg animate-pulse mb-4" />
            <div className="h-4 w-80 bg-slate-200/60 rounded-lg animate-pulse" />
          </div>
        ) : activeQuiz && user ? (
          <QuizRunner
            quiz={activeQuiz}
            user={user}
            syncedAttemptIds={syncedAttemptIds}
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
            <>
              <FallingQuizElements />
              <div className="relative z-10 max-w-md mx-auto px-4 sm:px-6 py-14 sm:py-20">
                <AuthCard
                  variant="light"
                  title="Sign in to view your history"
                  subtitle="Your completed assessments, scores, and marked answer sheets are linked to your account."
                  isGoogleSigningIn={isSigningIn}
                  onGoogleSignIn={() => void handleSignIn()}
                  onAuthSuccess={(name) => {
                    if (name) setDisplayNameOverride(name);
                  }}
                />
              </div>
            </>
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
            onAuthSuccess={(name) => {
              if (name) setDisplayNameOverride(name);
            }}
            onStartQuiz={(quiz) => setActiveQuiz(quiz)}
            onSeedSampleQuizzes={() => void handleSeedSampleQuizzes()}
            onOpenAdmin={() => setActiveView('admin')}
          />
        )}
      </main>

      <footer className="relative z-10 border-t border-[#D4AF37]/25 bg-[#0B1120] text-slate-300 font-['Poppins',sans-serif]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-wrap items-center justify-between gap-4 text-[13.5px] font-medium">
          <span className="font-['Poppins',sans-serif] font-extrabold text-white tracking-tight text-[15.5px]">
            Proctor<span className="text-[#D4AF37]">Quiz</span>
          </span>
          <span className="text-slate-300 font-medium">Monitored via Page Visibility API</span>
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
