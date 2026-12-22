import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { useEduVault } from '../../context/EduVaultContext';
import { BRANCHES, SEMESTERS } from '../../data/seedData';

interface AuthPageProps {
  onBackToLanding: () => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onBackToLanding }) => {
  const {
    appData,
    auth,
    appDataError,
    clearAppDataError,
    pendingEmailVerification,
    resendVerificationEmail,
    refreshEmailVerification,
    signInWithGoogle,
    signInWithGoogleRedirect,
    signInWithEmail,
    signOut,
  } = useEduVault();
  const { projectContext } = appData;

  const [showEmailForm, setShowEmailForm] = useState(false);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const branchOptions = appData.branches.length > 0 ? appData.branches : BRANCHES;
  const semesterOptions = appData.semesters.length > 0 ? appData.semesters : SEMESTERS;
  const [branch, setBranch] = useState<string>(branchOptions[0]);
  const [semester, setSemester] = useState<string>(semesterOptions[0]);
  const [showPassword, setShowPassword] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [showRedirectFallback, setShowRedirectFallback] = useState(false);

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    clearAppDataError();
    setIsBusy(true);
    const res = await signInWithGoogle();
    if (!res.ok && res.error) {
      setErrorMsg(res.error);
      if (res.suggestRedirect) {
        setShowRedirectFallback(true);
      }
    }
    setIsBusy(false);
  };

  const handleGoogleRedirect = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    clearAppDataError();
    setIsBusy(true);
    const res = await signInWithGoogleRedirect();
    if (!res.ok && res.error) {
      setErrorMsg(res.error);
      setIsBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setErrorMsg('Please enter both your email address and password.');
      return;
    }
    if (mode === 'register' && password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    setErrorMsg(null);
    setInfoMsg(null);
    clearAppDataError();
    setIsBusy(true);
    const res = await signInWithEmail(email, password, mode, displayName, branch, semester);
    if (!res.ok && res.error) {
      setErrorMsg(res.error);
    } else if (res.needsVerification) {
      setInfoMsg('Verification email sent. Check your inbox and click the link to finish signing in.');
    }
    setIsBusy(false);
  };

  const handleCheckVerified = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setIsBusy(true);
    const res = await refreshEmailVerification();
    if (!res.verified && res.error) {
      setErrorMsg(res.error);
    }
    setIsBusy(false);
  };

  const handleResendEmail = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setIsBusy(true);
    const res = await resendVerificationEmail();
    if (!res.ok && res.error) {
      setErrorMsg(res.error);
    } else if (res.ok) {
      setInfoMsg('Verification link re-sent. Please check your inbox and spam folder.');
    }
    setIsBusy(false);
  };

  const activeError = errorMsg || appDataError;

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[var(--ev-ivory)] text-[var(--ev-charcoal)]">
      {/* Left Architectural Context Column */}
      <aside className="dark-surface lg:col-span-5 bg-[#151A17] text-[#F5F2EA] p-7 sm:p-12 flex flex-col justify-between gap-10 arch-grid-dark">
        <div className="space-y-10">
          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={onBackToLanding}
              className="inline-flex items-center gap-2 text-xs font-medium text-[#F5F2EA]/78 hover:text-[#D4F35E] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back to {projectContext.productName}</span>
            </button>
            <div className="font-display font-bold text-lg flex items-center gap-2">
              <span className="inline-block w-2 h-2 bg-[#D4F35E]" aria-hidden="true" />
              <span>{projectContext.productName}</span>
            </div>
          </div>

          <div className="space-y-4 pt-4">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#D4F35E]">
              Firebase Authentication
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold leading-tight text-balance">
              One verified sign-in across Web and Android.
            </h1>
            <p className="text-sm text-[#F5F2EA]/75 leading-relaxed max-w-md">
              Sign in with Google to sync bookmarks, practice test scores, assignment progress, and
              study materials in real time. Faculty access is enforced automatically by verified
              Firestore role rules.
            </p>
          </div>
        </div>

        <div className="space-y-4 border-t border-[#F5F2EA]/14 pt-6 text-xs text-[#F5F2EA]/70">
          <div className="font-semibold text-[#F5F2EA]">{projectContext.institution}</div>
          <div>
            {projectContext.cohort} · {projectContext.courseTitle} ({projectContext.courseCode})
          </div>
          <div>
            Academic Year {projectContext.academicYear} · Guide: {projectContext.guide}
          </div>
        </div>
      </aside>

      {/* Right Focused Auth Surface */}
      <main className="lg:col-span-7 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md space-y-7">
          <div className="space-y-2">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--ev-charcoal)]">
              Sign in to {projectContext.productName}
            </h2>
            <p className="text-sm text-[var(--ev-muted)]">
              Authenticate securely with your account to enter the academic workspace.
            </p>
          </div>

          {activeError && (
            <div
              role="alert"
              className="flex flex-col gap-2.5 p-3.5 bg-[var(--ev-copper)]/14 border border-[var(--ev-copper)] text-sm text-[var(--ev-charcoal)]"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-[var(--ev-copper)] shrink-0 mt-0.5" aria-hidden="true" />
                <span className="break-words">{activeError}</span>
              </div>
              {appDataError && (
                <div className="flex flex-wrap gap-2 pl-6">
                  <button
                    type="button"
                    onClick={() => {
                      clearAppDataError();
                      setErrorMsg(null);
                    }}
                    className="px-3 py-1 text-xs font-semibold border border-[var(--ev-hairline-strong)] bg-[var(--ev-surface-elevated)] cursor-pointer"
                  >
                    Dismiss
                  </button>
                  <button
                    type="button"
                    onClick={() => void signOut()}
                    className="px-3 py-1 text-xs font-semibold bg-[#151A17] text-[#D4F35E] cursor-pointer"
                  >
                    Reset Session
                  </button>
                </div>
              )}
            </div>
          )}

          {infoMsg && (
            <div
              role="status"
              className="p-3.5 bg-[var(--ev-forest)] text-[#FAF8F3] text-xs font-medium leading-relaxed"
            >
              {infoMsg}
            </div>
          )}

          {pendingEmailVerification ? (
            <div className="border border-[var(--ev-hairline-strong)] bg-[var(--ev-surface)] p-5 space-y-4">
              <div className="space-y-1.5">
                <h3 className="font-display text-lg font-bold text-[var(--ev-charcoal)]">
                  Verify your email address
                </h3>
                <p className="text-xs text-[var(--ev-muted)] leading-relaxed">
                  We sent a verification link to <strong>{auth.email || email}</strong>. Click the link
                  in your inbox to activate Firestore sync and enter EduVault.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleCheckVerified()}
                  className="flex-1 py-2.5 px-4 bg-[#151A17] text-[#D4F35E] text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {isBusy ? 'Checking…' : "I've Verified — Continue"}
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleResendEmail()}
                  className="py-2.5 px-4 border border-[var(--ev-hairline-strong)] text-xs font-semibold text-[var(--ev-charcoal)] cursor-pointer disabled:opacity-60"
                >
                  Resend Email
                </button>
              </div>
              <button
                type="button"
                onClick={() => void signOut()}
                className="text-xs font-medium text-[var(--ev-copper)] hover:underline cursor-pointer"
              >
                Use a different account
              </button>
            </div>
          ) : (
            <>
              {/* Primary Google Sign-In */}
              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleGoogleLogin()}
                  className="w-full flex items-center justify-center gap-3 py-3.5 px-5 bg-[#151A17] text-[#D4F35E] font-semibold text-sm hover:bg-[#232b26] transition-colors cursor-pointer disabled:opacity-60 ev-tactile-btn"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                  <span>{isBusy ? 'Connecting to Firebase…' : 'Continue with Google'}</span>
                  <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleGoogleRedirect()}
                  className={`w-full py-2.5 px-4 text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-60 ${
                    showRedirectFallback
                      ? 'border-[var(--ev-forest)] bg-[var(--ev-forest)]/10 text-[var(--ev-charcoal)]'
                      : 'border-[var(--ev-hairline)] text-[var(--ev-muted)] hover:text-[var(--ev-charcoal)] hover:border-[var(--ev-hairline-strong)]'
                  }`}
                >
                  Popup blocked or on mobile? Sign in with Google via Redirect
                </button>
              </div>

          {/* Secondary Collapsible Email/Password Auth */}
          <div className="border border-[var(--ev-hairline)] bg-[var(--ev-surface)]">
            <button
              type="button"
              onClick={() => setShowEmailForm((v) => !v)}
              aria-expanded={showEmailForm}
              className="w-full px-4 py-3 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[var(--ev-charcoal)] cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Lock className="w-3.5 h-3.5 text-[var(--ev-forest)]" aria-hidden="true" />
                <span>Sign in or register with Email &amp; Password</span>
              </span>
              {showEmailForm ? (
                <ChevronUp className="w-4 h-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            {showEmailForm && (
              <div className="p-4 pt-2 border-t border-[var(--ev-hairline)] space-y-4">
                <div className="grid grid-cols-2 gap-1 p-1 bg-[var(--ev-ivory)] border border-[var(--ev-hairline)]">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setErrorMsg(null);
                    }}
                    className={`py-2 text-xs font-semibold cursor-pointer ${
                      mode === 'login'
                        ? 'bg-[#151A17] text-[#D4F35E]'
                        : 'text-[var(--ev-muted)] hover:text-[var(--ev-charcoal)]'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setErrorMsg(null);
                    }}
                    className={`py-2 text-xs font-semibold cursor-pointer ${
                      mode === 'register'
                        ? 'bg-[#151A17] text-[#D4F35E]'
                        : 'text-[var(--ev-muted)] hover:text-[var(--ev-charcoal)]'
                    }`}
                  >
                    Create Account
                  </button>
                </div>

                <form onSubmit={handleEmailSubmit} className="space-y-3.5" noValidate>
                  {mode === 'register' && (
                    <>
                      <div>
                        <label htmlFor="auth-name" className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--ev-muted)] mb-1">
                          Full Name
                        </label>
                        <input
                          id="auth-name"
                          type="text"
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          placeholder="e.g. Ananya Sharma"
                          className="w-full px-3.5 py-2.5 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-sm text-[var(--ev-charcoal)]"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label htmlFor="auth-branch" className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--ev-muted)] mb-1">
                            Branch
                          </label>
                          <select
                            id="auth-branch"
                            value={branch}
                            onChange={(e) => setBranch(e.target.value)}
                            className="w-full px-2.5 py-2.5 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs text-[var(--ev-charcoal)]"
                          >
                            {branchOptions.map((b) => (
                              <option key={b} value={b}>
                                {b}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label htmlFor="auth-sem" className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--ev-muted)] mb-1">
                            Semester
                          </label>
                          <select
                            id="auth-sem"
                            value={semester}
                            onChange={(e) => setSemester(e.target.value)}
                            className="w-full px-2.5 py-2.5 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs text-[var(--ev-charcoal)]"
                          >
                            {semesterOptions.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </>
                  )}

                  <div>
                    <label htmlFor="auth-email" className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--ev-muted)] mb-1">
                      Institutional or Personal Email
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@rrce.org"
                      autoComplete="email"
                      className="w-full px-3.5 py-2.5 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-sm text-[var(--ev-charcoal)]"
                    />
                  </div>

                  <div>
                    <label htmlFor="auth-password" className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--ev-muted)] mb-1">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimum 6 characters"
                        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                        className="w-full pl-3.5 pr-10 py-2.5 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-sm text-[var(--ev-charcoal)]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 inline-flex items-center justify-center text-[var(--ev-muted)] hover:text-[var(--ev-charcoal)] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isBusy}
                    className="w-full py-2.5 px-4 bg-[var(--ev-forest)] text-[#FAF8F3] text-xs font-semibold hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-60"
                  >
                    {isBusy
                      ? 'Submitting…'
                      : mode === 'login'
                        ? 'Sign In with Email'
                        : 'Create Student Account'}
                  </button>
                </form>
              </div>
            )}
          </div>
            </>
          )}

          <div className="flex items-start gap-2.5 pt-2 border-t border-[var(--ev-hairline)] text-xs text-[var(--ev-muted)]">
            <ShieldCheck className="w-4 h-4 text-[var(--ev-forest)] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              New accounts begin with Student access. Verified Faculty privileges are managed securely
              server-side through Firestore admin records and cannot be elevated from the browser.
            </span>
          </div>
        </div>
      </main>
    </div>
  );
};
