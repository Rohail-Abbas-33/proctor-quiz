import type { User } from 'firebase/auth';
import { LogOut } from 'lucide-react';
import type { AppView } from '../types';

interface HeaderProps {
  user: User | null;
  displayNameOverride?: string | null;
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  isSigningIn: boolean;
  quizLocked: boolean;
}

export function Header({
  user,
  displayNameOverride,
  activeView,
  onNavigate,
  onSignIn,
  onSignOut,
  isSigningIn,
  quizLocked,
}: HeaderProps) {
  const navItems: { id: AppView; label: string }[] = [
    { id: 'catalog', label: 'Assessment Library' },
    { id: 'my-attempts', label: 'Assessment History' },
    { id: 'admin', label: 'Admin Dashboard' },
  ];

  return (
    <header className="sticky top-0 z-30 bg-[#0B1120]/96 backdrop-blur-md border-b border-[#D4AF37]/25 shadow-sm shadow-[#0B1120]/20 font-['Poppins',sans-serif]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-[70px] flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          disabled={quizLocked}
          onClick={() => onNavigate('catalog')}
          className="font-['Poppins',sans-serif] text-xl sm:text-[23px] font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-default hover:text-[#F5DEB3] active:scale-[0.98] transition-all duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] rounded-md px-1 -mx-1"
        >
          Proctor<span className="text-[#D4AF37]">Quiz</span>
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        {!quizLocked ? (
          <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
            {navItems.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`relative py-2 px-1 text-[14.5px] font-semibold transition-colors duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] rounded-sm ${
                    isActive
                      ? 'text-[#F5DEB3]'
                      : 'text-slate-200 hover:text-white'
                  }`}
                >
                  {item.label}
                  <span
                    aria-hidden="true"
                    className={`absolute left-0 right-0 -bottom-[1px] h-[2px] rounded-full transition-all duration-200 ${
                      isActive
                        ? 'bg-[#D4AF37] opacity-100 scale-x-100'
                        : 'bg-[#D4AF37]/50 opacity-0 scale-x-75'
                    }`}
                  />
                </button>
              );
            })}
          </nav>
        ) : (
          <div className="hidden md:block text-[14.5px] font-medium text-[#F5DEB3] whitespace-nowrap shrink-0">
            Examination in progress
          </div>
        )}

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-4 shrink-0">
          {user ? (
            <div className="flex items-center gap-3.5">
              <span className="hidden sm:inline text-[14px] font-medium text-slate-200 max-w-[200px] truncate">
                {displayNameOverride || user.displayName || user.email}
              </span>
              <button
                type="button"
                disabled={quizLocked}
                onClick={onSignOut}
                className="inline-flex items-center gap-2 px-4 py-2 text-[13.5px] font-semibold text-white bg-[#172554]/60 border border-[#D4AF37]/35 rounded-xl hover:bg-[#172554] hover:border-[#D4AF37]/70 active:scale-[0.98] transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
              >
                <LogOut className="w-4 h-4 text-[#D4AF37]" aria-hidden="true" />
                Sign Out
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={isSigningIn}
              onClick={onSignIn}
              className="royal-btn-gold px-5 py-2 text-[14px] font-semibold rounded-xl transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5DEB3]"
            >
              {isSigningIn ? 'Signing in...' : 'Sign In'}
            </button>
          )}
        </div>
      </div>

      {/* Mobile navigation row when not locked in quiz */}
      {!quizLocked && (
        <nav
          className="md:hidden border-t border-white/10 bg-[#0B1120]/95 px-4 flex items-center gap-5 overflow-x-auto h-11"
          aria-label="Mobile navigation"
        >
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative h-full inline-flex items-center text-[13.5px] font-semibold transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${
                  isActive
                    ? 'text-[#F5DEB3] border-b-2 border-[#D4AF37]'
                    : 'text-slate-200 border-b-2 border-transparent hover:text-white'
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
