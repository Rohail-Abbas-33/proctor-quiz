import { useState, type FormEvent } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { AlertCircle, ArrowRight, Eye, EyeOff, Lock, Mail, User as UserIcon } from 'lucide-react';
import { auth } from '../firebase';
import { saveUserProfile } from '../services/quizService';

type AuthMode = 'signin' | 'register';

interface AuthCardProps {
  isGoogleSigningIn: boolean;
  onGoogleSignIn: () => void;
  onAuthSuccess?: (displayName?: string) => void;
  title?: string;
  subtitle?: string;
  variant?: 'dark' | 'light';
}

function getFriendlyAuthError(error: unknown, mode: AuthMode): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/email-already-in-use':
      return 'This email is already registered. Switch to Sign In or use a different email.';
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect email or password. Please check your details and try again.';
    case 'auth/user-not-found':
      return 'No account found for this email. Switch to Register to create one.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled yet in Firebase Console. Enable it under Authentication → Sign-in method, or use Google Sign-In below.';
    case 'auth/network-request-failed':
      return 'Network error. Check your internet connection and try again.';
    default:
      return mode === 'register'
        ? 'Could not create your account right now. Please try again.'
        : 'Could not sign you in right now. Please check your email and password.';
  }
}

export function AuthCard({
  isGoogleSigningIn,
  onGoogleSignIn,
  onAuthSuccess,
  title,
  subtitle,
  variant = 'dark',
}: AuthCardProps) {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isDark = variant === 'dark';

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMessage(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanedEmail = email.trim();
    const cleanedName = fullName.trim();

    if (mode === 'register' && cleanedName.length < 2) {
      setErrorMessage('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!cleanedEmail || !cleanedEmail.includes('@')) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setErrorMessage(
        mode === 'register'
          ? 'Password must be at least 6 characters long.'
          : 'Please enter your password (at least 6 characters).',
      );
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === 'register') {
        const credential = await createUserWithEmailAndPassword(
          auth,
          cleanedEmail,
          password,
        );
        await updateProfile(credential.user, { displayName: cleanedName });
        await saveUserProfile(
          credential.user.uid,
          cleanedName,
          credential.user.email || cleanedEmail,
        );
        onAuthSuccess?.(cleanedName);
      } else {
        const credential = await signInWithEmailAndPassword(
          auth,
          cleanedEmail,
          password,
        );
        onAuthSuccess?.(credential.user.displayName || undefined);
      }
    } catch (error) {
      setErrorMessage(getFriendlyAuthError(error, mode));
    } finally {
      setIsSubmitting(false);
    }
  };

  const busy = isSubmitting || isGoogleSigningIn;

  const containerClass = isDark
    ? 'bg-[#0B1120]/84 backdrop-blur-xl border border-[#D4AF37]/35 rounded-2xl p-6 sm:p-8 shadow-2xl shadow-black/45 text-white'
    : 'royal-glass-warm rounded-2xl p-6 sm:p-8 text-[#172033]';

  const tabTrackClass = isDark
    ? 'grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0B1120]/90 border border-white/12 mb-6'
    : 'grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#EEF2FF] border border-[#DBEAFE] mb-6';

  const activeTabClass = isDark
    ? 'bg-[#D4AF37] text-[#0B1120] shadow-sm hover:brightness-105'
    : 'bg-[#172554] text-[#F5DEB3] shadow-sm hover:bg-[#0B1120]';

  const inactiveTabClass = isDark
    ? 'text-slate-300 hover:bg-white/10 hover:text-white'
    : 'text-[#64748B] hover:bg-white hover:text-[#1D4ED8]';

  const labelClass = isDark
    ? 'block text-[13.5px] font-medium text-slate-200 mb-1.5'
    : 'block text-[13.5px] font-medium text-[#172033] mb-1.5';

  const inputClass = isDark
    ? 'w-full pl-11 pr-4 py-3 text-[15px] font-normal rounded-xl bg-[#172554]/45 border border-white/18 text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40 focus:border-[#D4AF37] transition-all'
    : 'w-full pl-11 pr-4 py-3 text-[15px] font-normal rounded-xl bg-white border border-[#CBD5E1] text-[#172033] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB] transition-all';

  const iconClass = isDark
    ? 'w-4.5 h-4.5 text-[#D4AF37] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none'
    : 'w-4.5 h-4.5 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none';

  return (
    <div className={containerClass}>
      {(title || subtitle) && (
        <div className="mb-5">
          {title && (
            <h2
              className={`text-[22px] font-semibold tracking-tight ${
                isDark ? 'text-white' : 'text-[#172033]'
              }`}
            >
              {title}
            </h2>
          )}
          {subtitle && (
            <p
              className={`text-[14.5px] font-normal mt-1.5 leading-relaxed ${
                isDark ? 'text-slate-300' : 'text-[#64748B]'
              }`}
            >
              {subtitle}
            </p>
          )}
        </div>
      )}

      {/* Simple Sign In / Register Toggle Tabs */}
      <div className={tabTrackClass} role="tablist" aria-label="Authentication mode">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'signin'}
          disabled={busy}
          onClick={() => switchMode('signin')}
          className={`py-2.5 text-[14px] font-semibold rounded-lg transition-all duration-200 ease-out active:scale-[0.98] cursor-pointer disabled:opacity-60 ${
            mode === 'signin' ? activeTabClass : inactiveTabClass
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'register'}
          disabled={busy}
          onClick={() => switchMode('register')}
          className={`py-2.5 text-[14px] font-semibold rounded-lg transition-all duration-200 ease-out active:scale-[0.98] cursor-pointer disabled:opacity-60 ${
            mode === 'register' ? activeTabClass : inactiveTabClass
          }`}
        >
          Register
        </button>
      </div>

      {/* Email / Password Form */}
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {mode === 'register' && (
          <div>
            <label htmlFor={`auth-name-${variant}`} className={labelClass}>
              Full Name
            </label>
            <div className="relative">
              <UserIcon className={iconClass} aria-hidden="true" />
              <input
                id={`auth-name-${variant}`}
                type="text"
                autoComplete="name"
                required
                maxLength={120}
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder="Enter your full name"
                className={inputClass}
              />
            </div>
          </div>
        )}

        <div>
          <label htmlFor={`auth-email-${variant}`} className={labelClass}>
            Email
          </label>
          <div className="relative">
            <Mail className={iconClass} aria-hidden="true" />
            <input
              id={`auth-email-${variant}`}
              type="email"
              autoComplete="email"
              required
              maxLength={160}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder="student@example.com"
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label htmlFor={`auth-password-${variant}`} className={labelClass}>
            Password
          </label>
          <div className="relative">
            <Lock className={iconClass} aria-hidden="true" />
            <input
              id={`auth-password-${variant}`}
              type={showPassword ? 'text' : 'password'}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              required
              minLength={6}
              maxLength={128}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder={mode === 'register' ? 'At least 6 characters' : 'Enter your password'}
              className={`${inputClass} pr-12`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className={`p-1.5 rounded-lg absolute right-2.5 top-1/2 -translate-y-1/2 transition-all duration-200 ease-out active:scale-90 cursor-pointer ${
                isDark
                  ? 'text-slate-300 hover:bg-white/10 hover:text-white'
                  : 'text-[#64748B] hover:bg-slate-100 hover:text-[#172033]'
              }`}
            >
              {showPassword ? (
                <EyeOff className="w-4.5 h-4.5" aria-hidden="true" />
              ) : (
                <Eye className="w-4.5 h-4.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className={`flex items-start gap-2.5 px-4 py-3 rounded-xl border text-[13.5px] font-medium leading-snug ${
              isDark
                ? 'bg-red-500/15 border-red-400/45 text-red-100'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            <AlertCircle
              className={`w-4.5 h-4.5 shrink-0 mt-0.5 ${isDark ? 'text-red-300' : 'text-red-600'}`}
              aria-hidden="true"
            />
            <span>{errorMessage}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={busy}
          className="royal-btn-gold w-full inline-flex items-center justify-center gap-2 px-6 py-3 text-[15px] font-semibold rounded-xl transition-all duration-200 ease-out cursor-pointer disabled:opacity-60"
        >
          {isSubmitting
            ? mode === 'register'
              ? 'Creating account...'
              : 'Signing in...'
            : mode === 'register'
              ? 'Register'
              : 'Sign In'}
          <ArrowRight className="w-4.5 h-4.5" aria-hidden="true" />
        </button>
      </form>

      {/* Google Sign-In option (kept for students & required for Admin accounts) */}
      <div className="flex items-center gap-3 my-5">
        <div className={`h-px flex-1 ${isDark ? 'bg-white/15' : 'bg-slate-200'}`} />
        <span
          className={`text-[12px] font-medium tracking-[0.08em] ${
            isDark ? 'text-slate-400' : 'text-[#64748B]'
          }`}
        >
          or
        </span>
        <div className={`h-px flex-1 ${isDark ? 'bg-white/15' : 'bg-slate-200'}`} />
      </div>

      <button
        type="button"
        disabled={busy}
        onClick={onGoogleSignIn}
        className={`w-full inline-flex items-center justify-center gap-3 px-5 py-3 text-[14.5px] font-semibold rounded-xl border transition-all duration-200 ease-out active:scale-[0.98] cursor-pointer disabled:opacity-60 ${
          isDark
            ? 'bg-white text-[#172033] border-white hover:bg-[#F5F7FB] hover:border-[#D4AF37]'
            : 'royal-btn-navy border-[#172554]'
        }`}
      >
        <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
          />
          <path
            fill="#34A853"
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
          />
          <path
            fill="#FBBC05"
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
          />
          <path
            fill="#EA4335"
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
          />
        </svg>
        {isGoogleSigningIn ? 'Signing in...' : 'Continue with Google'}
      </button>
    </div>
  );
}
