import React, { useState, lazy, Suspense } from 'react';
import {
  Check,
  CheckSquare,
  LogOut,
  Mail,
  Lock,
  User as UserIcon,
  Eye,
  EyeOff,
  Flame,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { normalizeProfilePhotoURL } from '@/services/userService';
import { useModalTransition } from '@/hooks/useModalTransition';
const MainPage = lazy(() => import('./MainPage').then((m) => ({ default: m.MainPage })));
const SettingsModal = lazy(() =>
  import('@/components/settings/SettingsModal').then((m) => ({ default: m.SettingsModal }))
);


type AuthMode = 'login' | 'signup' | 'profile';

export function AuthPage() {
  const { user, userProfile, loading } = useAuth();
  const { lang, setLanguage, t, pick } = useLanguage();
  const [mode, setMode] = useState<AuthMode>('login');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isSignOutConfirmOpen, setIsSignOutConfirmOpen] = useState(false);
  const signOutModal = useModalTransition(isSignOutConfirmOpen);
  const [showPassword, setShowPassword] = useState(false);

  // Login form state
  const [loginData, setLoginData] = useState({
    email: '',
    password: '',
  });

  // Signup form state
  const [signupData, setSignupData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    displayName: '',
  });

  const handleConfirmLogout = async () => {
    try {
      setIsSubmitting(true);
      const { signOut } = await import('@/services/authService');
      await signOut();
      setIsSignOutConfirmOpen(false);
    } catch (err) {
      setError('Could not sign out. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen" aria-live="polite">
        <div className="text-center">
          <div className="mb-4">
            <div className="w-12 h-12 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin mx-auto"></div>
          </div>
          <p className="text-gray-600 font-medium">{t.common.loading}</p>
        </div>
      </div>
    );
  }

  if (user) {
    // Use Firestore profile data, fall back to Auth data while loading
    const profileName = userProfile?.displayName || user.displayName || user.email || 'User';
    const profilePhoto = normalizeProfilePhotoURL(userProfile?.photoURL || user.photoURL || '');

    return (
      <div className="min-h-screen">
        {/* Main app content with Unified Sticky Top Bar & Mobile Floating Dock */}
        <Suspense fallback={<div className="p-4">{t.common.loadingApp}</div>}>
          <MainPage
            profileName={profileName}
            profilePhoto={profilePhoto}
            userEmail={user.email || ''}
            isSigningOut={isSubmitting}
            onOpenSettings={() => setIsSettingsOpen(true)}
            onRequestSignOut={() => setIsSignOutConfirmOpen(true)}
          />
        </Suspense>

        {/* Settings Modal */}
        <Suspense>
          <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />
        </Suspense>

        {/* Sign Out Confirmation Modal */}
        {signOutModal.shouldRender && (
          <div
            className={`${signOutModal.backdropClass} fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm`}
            onClick={(e) => {
              if (e.target === e.currentTarget && !isSubmitting) setIsSignOutConfirmOpen(false);
            }}
          >
            <div className={`${signOutModal.panelClass} w-full max-w-sm rounded-2xl border border-purple-100/90 bg-white/95 backdrop-blur-2xl p-5 sm:p-6 shadow-[0_24px_56px_rgba(120,87,255,0.25)] space-y-4`}>
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-purple-600 via-fuchsia-600 to-pink-500 text-white shadow-md shadow-purple-500/30">
                  <LogOut size={20} />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-gray-900 tracking-tight">
                    {t.nav.signOutTitle}
                  </h3>
                  <p className="text-xs text-gray-500 font-medium mt-0.5">{t.nav.signOutDesc}</p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsSignOutConfirmOpen(false)}
                  disabled={isSubmitting}
                  className="flex-1 min-h-[40px] rounded-xl border border-gray-200 bg-gray-100 hover:bg-gray-200 text-sm font-bold text-gray-700 transition disabled:opacity-50"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="button"
                  onClick={handleConfirmLogout}
                  disabled={isSubmitting}
                  className="flex-1 min-h-[40px] rounded-xl bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 text-sm font-bold text-white shadow-md shadow-purple-500/25 hover:brightness-110 transition disabled:opacity-50"
                >
                  {isSubmitting ? t.nav.signingOut : t.nav.signOut}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  const handleLoginChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setLoginData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSignupChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setSignupData((prev) => ({ ...prev, [name]: value }));
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!loginData.email || !loginData.password) {
      setError('Enter both email and password.');
      return;
    }

    try {
      setIsSubmitting(true);
      const { signIn } = await import('@/services/authService');
      await signIn(loginData.email, loginData.password);
    } catch (err: any) {
      const errorMessage = err.message || 'Failed to sign in';
      if (errorMessage.includes('user-not-found')) {
        setError('No account found for this email. Check the address or create an account.');
      } else if (errorMessage.includes('wrong-password') || errorMessage.includes('invalid-credential')) {
        setError('Incorrect email or password. Please try again.');
      } else if (errorMessage.includes('invalid-email')) {
        setError('Enter a valid email address, like name@example.com.');
      } else if (errorMessage.includes('too-many-requests')) {
        setError('Too many attempts. Wait a moment, then try again.');
      } else if (errorMessage.includes('network-request-failed')) {
        setError('Network issue. Check your connection and try again.');
      } else {
        setError('Could not sign in right now. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!signupData.email || !signupData.password || !signupData.confirmPassword) {
      setError('Complete all required fields.');
      return;
    }

    if (signupData.password !== signupData.confirmPassword) {
      setError('Passwords do not match. Re-enter both fields.');
      return;
    }

    if (signupData.password.length < 6) {
      setError('Use at least 6 characters for your password.');
      return;
    }

    if (signupData.displayName.trim().length === 0) {
      setError('Enter a display name.');
      return;
    }

    try {
      setIsSubmitting(true);
      const { signUp } = await import('@/services/authService');
      await signUp(signupData.email, signupData.password, signupData.displayName);
    } catch (err: any) {
      const errorMessage = err.message || 'Failed to sign up';
      if (errorMessage.includes('email-already-in-use')) {
        setError('This email is already in use. Sign in or use a different email.');
      } else if (errorMessage.includes('weak-password')) {
        setError('Use at least 6 characters for your password.');
      } else if (errorMessage.includes('invalid-email')) {
        setError('Enter a valid email address, like name@example.com.');
      } else if (errorMessage.includes('network-request-failed')) {
        setError('Network issue. Check your connection and try again.');
      } else {
        setError('Could not create your account right now. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    try {
      setIsSubmitting(true);
      const { signInWithGoogle } = await import('@/services/authService');
      await signInWithGoogle();
    } catch (err: any) {
      const errorMessage = err.message || 'Failed to sign in with Google';
      if (errorMessage.includes('popup-closed-by-user')) {
        setError('Google sign-in was cancelled.');
      } else if (errorMessage.includes('popup-blocked')) {
        setError('Pop-up was blocked. Allow pop-ups for this site, then try again.');
      } else if (errorMessage.includes('network-request-failed')) {
        setError('Network issue. Check your connection and try again.');
      } else {
        setError('Google sign-in failed. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const switchToLogin = () => {
    setMode('login');
    setError(null);
    setShowPassword(false);
    setLoginData({ email: '', password: '' });
  };

  const switchToSignup = () => {
    setMode('signup');
    setError(null);
    setShowPassword(false);
    setSignupData({
      email: '',
      password: '',
      confirmPassword: '',
      displayName: '',
    });
  };

  return (
    <div className="min-h-dvh w-full flex items-center justify-center p-3 sm:p-5 lg:p-6 relative overflow-hidden">
      {/* Subtle ambient decorative glow behind card (hidden cleanly in Solid Mode) */}
      <div className="auth-ambient-glow pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-24 -left-24 w-72 h-72 sm:w-96 sm:h-96 rounded-full bg-purple-400/20 blur-3xl" />
        <div className="absolute -bottom-24 -right-24 w-72 h-72 sm:w-96 sm:h-96 rounded-full bg-pink-400/20 blur-3xl" />
      </div>

      {/* Subtle quick language toggle on Auth screen with Sliding Pill */}
      <div className="fixed top-3.5 right-3.5 sm:top-5 sm:right-5 z-20 grid grid-cols-2 p-1 rounded-xl bg-white/85 backdrop-blur-md border border-purple-200/80 shadow-sm min-w-[84px]">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1 bottom-1 left-1 rounded-lg bg-purple-600 shadow-2xs transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
          style={{
            width: 'calc((100% - 8px) / 2)',
            transform: `translate3d(${lang === 'th' ? '100%' : '0%'}, 0, 0)`,
          }}
        />
        <button
          type="button"
          data-sound="switch"
          onClick={() => setLanguage('en')}
          className={`relative z-10 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors text-center ${
            lang === 'en' ? 'text-white' : 'text-slate-600 hover:text-purple-700'
          }`}
        >
          EN
        </button>
        <button
          type="button"
          data-sound="switch"
          onClick={() => setLanguage('th')}
          className={`relative z-10 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors text-center ${
            lang === 'th' ? 'text-white' : 'text-slate-600 hover:text-purple-700'
          }`}
        >
          ไทย
        </button>
      </div>

      {/* Main Split Card — visual-first, minimal copy, single viewport */}
      <div className="page-enter relative z-10 w-full max-w-[420px] lg:max-w-[880px] grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden bg-white border border-purple-200/80 shadow-[0_24px_64px_rgba(88,28,135,0.18)]">
        {/* Left Visual Showcase Panel (Desktop / iPad Landscape lg+, adapts to all 4 themes) */}
        <div className="auth-showcase-panel hidden lg:flex lg:col-span-5 flex-col justify-between p-7 bg-gradient-to-br from-[#230942] via-[#3a1068] to-[#52156b] text-white relative overflow-hidden select-none">
          {/* Subtle architectural dot pattern & soft light */}
          <div
            className="absolute inset-0 opacity-[0.07] pointer-events-none"
            style={{
              backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)',
              backgroundSize: '18px 18px',
            }}
          />
          <div className="auth-showcase-glow absolute -right-16 -top-16 w-52 h-52 rounded-full bg-fuchsia-500/20 blur-3xl pointer-events-none" />
          <div className="auth-showcase-glow absolute -left-16 -bottom-16 w-56 h-56 rounded-full bg-purple-400/15 blur-3xl pointer-events-none" />

          {/* Top Signature Brand Lockup */}
          <div className="relative z-10 flex items-center gap-3 group">
            <div className="relative shrink-0">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-purple-500 via-fuchsia-500 to-pink-500 border border-white/25 shadow-[0_8px_22px_rgba(217,70,239,0.35)] transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3">
                <CheckSquare className="w-5 h-5 text-white stroke-[2.4]" />
              </div>
              <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-300 text-purple-950 theme-preview-locked shadow-sm ring-2 ring-[#261e4a]">
                <Sparkles className="w-2.5 h-2.5 stroke-[2.6]" />
              </span>
            </div>
            <div className="min-w-0">
              <div className="flex items-baseline text-[23px] font-black tracking-tight leading-none">
                <span className="text-white">Task</span>
                <span className="auth-brand-accent bg-gradient-to-r from-amber-200 via-pink-300 to-purple-200 bg-clip-text text-transparent">
                  Tracker
                </span>
              </div>
              <p className="text-[9.5px] font-bold uppercase tracking-[0.2em] text-purple-200/75 mt-1">
                Tasks · Habits · Flow
              </p>
            </div>
          </div>

          {/* Center Product Visual Collage (Show, Don't Tell) */}
          <div className="relative z-10 my-6 space-y-3">
            {/* Mini Workspace Preview Card */}
            <div className="auth-showcase-card rounded-2xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-3.5 shadow-[0_12px_32px_rgba(15,5,30,0.3)] space-y-2.5">
              {/* Signature 7-Day Color Dots + Live Pill */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1">
                  {[
                    { l: 'S', bg: 'bg-rose-400/90' },
                    { l: 'M', bg: 'bg-amber-300/95 text-purple-950 theme-preview-locked' },
                    { l: 'T', bg: 'bg-pink-400/90' },
                    { l: 'W', bg: 'bg-emerald-400/90' },
                    { l: 'T', bg: 'bg-orange-400/90' },
                    { l: 'F', bg: 'bg-sky-400/90' },
                    { l: 'S', bg: 'bg-violet-400/90' },
                  ].map((d, i) => (
                    <span
                      key={i}
                      className={`w-5 h-5 rounded-md text-[9px] font-black flex items-center justify-center ${d.bg} ${
                        i === 1 ? 'ring-2 ring-white/80 scale-105' : 'opacity-80 text-white'
                      }`}
                    >
                      {d.l}
                    </span>
                  ))}
                </div>
                <span className="text-[10px] font-bold text-emerald-300 bg-emerald-400/15 px-2 py-0.5 rounded-full">
                  3 / 4
                </span>
              </div>

              {/* Mini Task & Habit Rows */}
              <div className="space-y-1.5 pt-0.5">
                <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-white/[0.07]">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-4 h-4 rounded-md bg-emerald-400 text-purple-950 theme-preview-locked flex items-center justify-center shrink-0">
                      <Check className="w-2.5 h-2.5 stroke-[3.5]" />
                    </span>
                    <span className="text-[11.5px] font-semibold text-white/60 line-through truncate">
                      {t.auth.morningReview}
                    </span>
                  </div>
                  <span className="text-[10px] font-bold text-orange-300 inline-flex items-center gap-0.5 shrink-0">
                    <Flame className="w-2.5 h-2.5" />
                    {pick('28d', '28 วัน')}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-white/[0.11] border border-white/15">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-4 h-4 rounded-md border-[1.5px] border-purple-300/80 shrink-0" />
                    <span className="text-[11.5px] font-bold text-white truncate">
                      {t.auth.projectMilestone}
                    </span>
                  </div>
                  <span className="text-[9.5px] font-bold text-amber-200 bg-amber-400/20 px-1.5 py-0.5 rounded-md shrink-0">
                    {t.common.today}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-white/[0.06]">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-4 h-4 rounded-md bg-emerald-400 text-purple-950 theme-preview-locked flex items-center justify-center shrink-0">
                      <Check className="w-2.5 h-2.5 stroke-[3.5]" />
                    </span>
                    <span className="text-[11.5px] font-semibold text-white/60 line-through truncate">
                      {t.auth.dailyPractice}
                    </span>
                  </div>
                  <span className="text-[10px] font-bold text-purple-200/80 shrink-0">
                    08:00
                  </span>
                </div>
              </div>
            </div>

            {/* Mini Contribution Heatmap Card */}
            <div className="auth-showcase-card rounded-2xl bg-white/[0.07] border border-white/15 backdrop-blur-md p-3.5 shadow-[0_10px_28px_rgba(15,5,30,0.25)]">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10.5px] font-bold text-purple-200/90">
                  {t.auth.consistency}
                </span>
                <span className="text-[11px] font-black text-pink-300">94%</span>
              </div>
              <div className="grid grid-cols-12 gap-1">
                {[
                  2, 3, 3, 2, 3, 1, 3, 3, 2, 3, 3, 3,
                  3, 3, 1, 3, 3, 3, 2, 3, 3, 3, 2, 3,
                  1, 2, 3, 3, 2, 3, 3, 1, 3, 3, 3, 3,
                  3, 3, 3, 2, 3, 3, 3, 3, 2, 3, 3, 4,
                ].map((lvl, idx) => (
                  <span
                    key={idx}
                    className={`aspect-square rounded-[3px] ${
                      lvl === 4
                        ? 'bg-amber-300 ring-1 ring-amber-200'
                        : lvl === 3
                        ? 'bg-gradient-to-tr from-fuchsia-400 to-pink-300'
                        : lvl === 2
                        ? 'bg-purple-400/70'
                        : 'bg-white/10'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Quiet Minimal Footer Line */}
          <p className="relative z-10 text-xs font-medium text-purple-200/75 tracking-tight">
            {t.auth.tagline}
          </p>
        </div>

        {/* Mobile / Tablet Brand Header Strip (< lg) */}
        <div className="lg:hidden px-5 pt-5 pb-3.5 bg-white border-b border-purple-100/80 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="relative shrink-0">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-purple-600 via-fuchsia-600 to-pink-500 text-white shadow-md shadow-purple-500/25">
                <CheckSquare className="w-5 h-5 text-white stroke-[2.4]" />
              </div>
              <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-amber-300 text-purple-950 theme-preview-locked shadow-xs ring-2 ring-white">
                <Sparkles className="w-2 h-2 stroke-[2.8]" />
              </span>
            </div>
            <div>
              <div className="flex items-baseline text-lg font-black tracking-tight leading-none">
                <span className="text-slate-900">Task</span>
                <span className="bg-gradient-to-r from-purple-600 to-pink-500 bg-clip-text text-transparent">
                  Tracker
                </span>
              </div>
              <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-slate-400 mt-0.5">
                Tasks · Habits · Flow
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1" aria-hidden="true">
            {[
              'bg-rose-400',
              'bg-amber-400',
              'bg-pink-400',
              'bg-emerald-400',
              'bg-orange-400',
              'bg-sky-400',
              'bg-violet-500',
            ].map((color, idx) => (
              <span key={idx} className={`w-1.5 h-1.5 rounded-full ${color}`} />
            ))}
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="lg:col-span-7 p-5 sm:p-7 lg:p-9 flex flex-col justify-center bg-white">
          {/* Heading + Borderless Segmented Switcher */}
          <div className="flex items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight leading-tight">
                {mode === 'login' ? t.auth.signIn : t.auth.createAccount}
              </h2>
            </div>

            <div className="relative grid grid-cols-2 p-1 bg-purple-50/90 rounded-xl shrink-0">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1 bottom-1 left-1 rounded-lg bg-white shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
                style={{
                  width: 'calc((100% - 8px) / 2)',
                  transform: `translate3d(${mode === 'signup' ? '100%' : '0%'}, 0, 0)`,
                }}
              />
              <button
                type="button"
                data-sound="switch"
                onClick={switchToLogin}
                className={`relative z-10 px-3 py-1.5 rounded-lg text-xs font-bold text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 whitespace-nowrap ${
                  mode === 'login'
                    ? 'text-purple-800'
                    : 'text-slate-500 hover:text-purple-800'
                }`}
              >
                {t.auth.signIn}
              </button>
              <button
                type="button"
                data-sound="switch"
                onClick={switchToSignup}
                className={`relative z-10 px-3 py-1.5 rounded-lg text-xs font-bold text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 whitespace-nowrap ${
                  mode === 'signup'
                    ? 'text-purple-800'
                    : 'text-slate-500 hover:text-purple-800'
                }`}
              >
                {t.auth.signUp}
              </button>
            </div>
          </div>

          {/* Error Message */}
          {error && (
            <div role="alert" className="mb-4 px-3.5 py-2.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs sm:text-sm font-semibold">
              {error}
            </div>
          )}

          {/* Form Content */}
          {mode === 'login' ? (
            <form onSubmit={handleLoginSubmit} className="space-y-3.5">
              <div>
                <label htmlFor="login-email" className="block text-xs font-bold text-gray-700 mb-1">
                  {t.auth.emailAddress}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-purple-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-email"
                    type="email"
                    name="email"
                    value={loginData.email}
                    onChange={handleLoginChange}
                    placeholder="you@example.com"
                    autoComplete="email"
                    disabled={isSubmitting}
                    className="w-full h-10 sm:h-11 pl-10 pr-3.5 bg-slate-50/80 hover:bg-slate-100/70 border border-slate-200/90 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/25 focus:border-purple-500 disabled:opacity-60 transition-all"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="login-password" className="block text-xs font-bold text-gray-700 mb-1">
                  {t.auth.password}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-purple-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    value={loginData.password}
                    onChange={handleLoginChange}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    disabled={isSubmitting}
                    className="w-full h-10 sm:h-11 pl-10 pr-10 bg-slate-50/80 hover:bg-slate-100/70 border border-slate-200/90 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/25 focus:border-purple-500 disabled:opacity-60 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-purple-600 transition"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full h-10 sm:h-11 mt-1 bg-gradient-to-r from-purple-600 to-pink-500 hover:from-purple-700 hover:to-pink-600 text-white text-sm font-bold rounded-xl shadow-md shadow-purple-500/25 hover:shadow-lg hover:-translate-y-0.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 focus-visible:ring-offset-2"
              >
                <span>{isSubmitting ? t.auth.signingIn : t.auth.signIn}</span>
                {!isSubmitting && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>
          ) : (
            <form onSubmit={handleSignupSubmit} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="signup-name" className="block text-xs font-bold text-gray-700 mb-1">
                    {t.auth.displayName}
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-purple-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="signup-name"
                      type="text"
                      name="displayName"
                      value={signupData.displayName}
                      onChange={handleSignupChange}
                      placeholder={t.auth.yourName}
                      autoComplete="name"
                      disabled={isSubmitting}
                      className="w-full h-10 pl-9 pr-3 bg-slate-50/80 hover:bg-slate-100/70 border border-slate-200/90 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/25 focus:border-purple-500 disabled:opacity-60 transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="signup-email" className="block text-xs font-bold text-gray-700 mb-1">
                    {t.auth.emailAddress}
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-purple-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="signup-email"
                      type="email"
                      name="email"
                      value={signupData.email}
                      onChange={handleSignupChange}
                      placeholder="you@example.com"
                      autoComplete="email"
                      disabled={isSubmitting}
                      className="w-full h-10 pl-9 pr-3 bg-slate-50/80 hover:bg-slate-100/70 border border-slate-200/90 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/25 focus:border-purple-500 disabled:opacity-60 transition-all"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="signup-password" className="block text-xs font-bold text-gray-700 mb-1">
                    {t.auth.password}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-purple-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="signup-password"
                      type={showPassword ? 'text' : 'password'}
                      name="password"
                      value={signupData.password}
                      onChange={handleSignupChange}
                      placeholder={t.auth.minChars}
                      autoComplete="new-password"
                      disabled={isSubmitting}
                      className="w-full h-10 pl-9 pr-9 bg-slate-50/80 hover:bg-slate-100/70 border border-slate-200/90 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/25 focus:border-purple-500 disabled:opacity-60 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-purple-600 transition"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="signup-confirm" className="block text-xs font-bold text-gray-700 mb-1">
                    {t.auth.confirmPassword}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-purple-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="signup-confirm"
                      type={showPassword ? 'text' : 'password'}
                      name="confirmPassword"
                      value={signupData.confirmPassword}
                      onChange={handleSignupChange}
                      placeholder={t.auth.repeatPassword}
                      autoComplete="new-password"
                      disabled={isSubmitting}
                      className="w-full h-10 pl-9 pr-3 bg-slate-50/80 hover:bg-slate-100/70 border border-slate-200/90 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/25 focus:border-purple-500 disabled:opacity-60 transition-all"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full h-10 sm:h-11 mt-1 bg-gradient-to-r from-purple-600 to-pink-500 hover:from-purple-700 hover:to-pink-600 text-white text-sm font-bold rounded-xl shadow-md shadow-purple-500/25 hover:shadow-lg hover:-translate-y-0.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 focus-visible:ring-offset-2"
              >
                <span>{isSubmitting ? t.auth.creatingAccount : t.auth.createAccount}</span>
                {!isSubmitting && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>
          )}

          {/* Divider */}
          <div className="my-4 flex items-center gap-3">
            <div className="flex-1 border-t border-purple-100" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
              {t.auth.orContinueWith}
            </span>
            <div className="flex-1 border-t border-purple-100" />
          </div>

          {/* Official Full-Color Google Sign-In Button */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isSubmitting}
            className="w-full h-10 sm:h-11 bg-white hover:bg-purple-50/60 border border-purple-200 hover:border-purple-300 text-gray-800 text-sm font-bold rounded-xl shadow-2xs transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500"
          >
            <svg className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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
            <span>{isSubmitting ? t.auth.signingIn : t.auth.continueWithGoogle}</span>
          </button>

          {/* Footer Switch Link */}
          <p className="text-center text-gray-500 text-xs mt-4 font-medium">
            {mode === 'login' ? (
              <>
                {t.auth.noAccount}{' '}
                <button
                  type="button"
                  onClick={switchToSignup}
                  className="text-purple-700 hover:text-purple-900 font-bold hover:underline"
                >
                  {t.auth.signUp}
                </button>
              </>
            ) : (
              <>
                {t.auth.haveAccount}{' '}
                <button
                  type="button"
                  onClick={switchToLogin}
                  className="text-purple-700 hover:text-purple-900 font-bold hover:underline"
                >
                  {t.auth.signIn}
                </button>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}

export default AuthPage;
