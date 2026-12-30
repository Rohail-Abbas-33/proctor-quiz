import type { User } from 'firebase/auth';
import { LogOut } from 'lucide-react';
import type { AppView } from '../types';

interface HeaderProps {
  user: User | null;
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  isSigningIn: boolean;
  quizLocked: boolean;
}

export function Header({
  user,
  activeView,
  onNavigate,
  onSignIn,
  onSignOut,
  isSigningIn,
  quizLocked,
}: HeaderProps) {
  const navItems: { id: AppView; label: string }[] = [
    { id: 'catalog', label: 'Assessments' },
    { id: 'my-attempts', label: 'My Attempts' },
    { id: 'admin', label: 'Admin Dashboard' },
  ];

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          disabled={quizLocked}
          onClick={() => onNavigate('catalog')}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          ProctorQuiz
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        {!quizLocked ? (
          <nav className="hidden md:flex items-center gap-6" aria-label="Primary navigation">
            {navItems.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-sm ${
                    isActive
                      ? 'text-slate-900 border-slate-900'
                      : 'text-slate-600 border-transparent hover:text-slate-900 hover:border-slate-300'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        ) : (
          <div className="hidden md:block text-sm text-slate-500 whitespace-nowrap shrink-0">
            Assessment in progress
          </div>
        )}

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <div className="flex items-center gap-3">
              <span className="hidden sm:inline text-sm text-slate-600 max-w-[180px] truncate">
                {user.displayName || user.email}
              </span>
              <button
                type="button"
                disabled={quizLocked}
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                Sign out
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={isSigningIn}
              onClick={onSignIn}
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              {isSigningIn ? 'Signing in...' : 'Sign in'}
            </button>
          )}
        </div>
      </div>

      {/* Mobile navigation row when not locked in quiz */}
      {!quizLocked && (
        <nav
          className="md:hidden border-t border-slate-100 px-4 flex items-center gap-5 overflow-x-auto h-11"
          aria-label="Mobile navigation"
        >
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`text-xs font-medium transition-colors whitespace-nowrap shrink-0 py-2 border-b-2 cursor-pointer ${
                  isActive
                    ? 'text-slate-900 border-slate-900'
                    : 'text-slate-600 border-transparent'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
}
