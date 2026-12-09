import React, { useEffect, useState } from 'react';
import { AlertTriangle, ArrowLeft, CheckCircle2, KeyRound, Lock, Mail, RefreshCw, ShieldOff } from 'lucide-react';
import { useFleet } from '../../context/FleetContext';
import { ADMIN_EMAIL } from '../../lib/supabase';

interface AdminAuthPortalProps {
  onGoMain: () => void;
}

export const AdminAuthPortal: React.FC<AdminAuthPortalProps> = ({ onGoMain }) => {
  const {
    supabaseConfigured,
    authUser,
    emailVerified,
    isAdmin,
    adminSessionToken,
    admin2faVerified,
    loginWithEmail,
    loginWithGoogle,
    requestPasswordReset,
    resendVerification,
    refreshEmailVerification,
    establishAdminServerSession,
    verifyAdmin2fa,
    adminLogout,
  } = useFleet();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [step, setStep] = useState<'login' | '2fa'>('login');

  useEffect(() => {
    let active = true;
    const syncSession = async () => {
      if (!authUser) {
        setStep('login');
        return;
      }
      if (!isAdmin) {
        if (authUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase() && !emailVerified) {
          setErrorMsg(
            `Email verification required for ${authUser.email}. Please verify your email address before accessing the CEO Dashboard.`
          );
        } else {
          setErrorMsg(
            `Access denied for ${authUser.email || 'this account'}. Only authorized Super Administrators (${ADMIN_EMAIL}) can enter this control center.`
          );
        }
        return;
      }
      if (!adminSessionToken) {
        setLoading(true);
        try {
          const { twoFactorRequired } = await establishAdminServerSession();
          if (active && twoFactorRequired) {
            setStep('2fa');
          }
        } catch (err: unknown) {
          if (active) {
            setErrorMsg(err instanceof Error ? err.message : 'Unable to verify Super Admin session.');
          }
        } finally {
          if (active) setLoading(false);
        }
      } else if (!admin2faVerified) {
        setStep('2fa');
      }
    };
    void syncSession();
    return () => {
      active = false;
    };
  }, [authUser, emailVerified, isAdmin, adminSessionToken, admin2faVerified, establishAdminServerSession]);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    if (email.trim().toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
      setErrorMsg('Access restricted: This email is not an authorized FleetMind Super Admin account.');
      return;
    }
    setLoading(true);
    try {
      await loginWithEmail(email.trim(), password);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    setLoading(true);
    try {
      await loginWithGoogle('transporter');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleCeoPasswordReset = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    setLoading(true);
    try {
      await requestPasswordReset(ADMIN_EMAIL);
      setStatusMsg(`Password reset link sent to ${ADMIN_EMAIL}. Check your inbox and follow the recovery link.`);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send CEO password reset email.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify2fa = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      await verifyAdmin2fa(totpCode.trim());
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid 6-digit authenticator code.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050914] text-slate-100 flex flex-col justify-between px-4 py-8">
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <button
          type="button"
          onClick={onGoMain}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-[#0A1120] px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white hover:border-slate-700"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to FleetMind Main Site
        </button>
        <span className="text-[11px] font-mono uppercase tracking-wider text-orange-400">
          Restricted Executive Portal
        </span>
      </div>

      <div className="max-w-md w-full mx-auto my-8">
        <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-7 shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-white px-2 py-1.5 shadow-sm shrink-0 flex items-center justify-center">
              <img
                src="/assets/aistudio/FleetMind_Logistics_Logo_d2afd695.png"
                alt="FleetMind Logo"
                className="h-9 w-auto object-contain"
              />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white tracking-tight">FleetMind Super Admin</h1>
              <p className="text-xs text-slate-400">CEO &amp; Platform Operations Control Center</p>
            </div>
          </div>

          <div className="mt-5 rounded-xl border border-slate-800 bg-[#050914] px-3.5 py-2.5 text-[11px] text-slate-400 space-y-1">
            <p>
              Primary CEO Account: <strong className="text-orange-400 font-mono">{ADMIN_EMAIL}</strong>
            </p>
            <p>
              Authorized administrators only. Public admin sign-up is blocked; all administrative reads and writes are audit-logged.
            </p>
          </div>

          {!supabaseConfigured && (
            <div
              role="status"
              className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200 flex items-start gap-2.5"
            >
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                Supabase environment variables (VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY) are required to sign in.
              </span>
            </div>
          )}

          {statusMsg && (
            <div
              role="status"
              className="mt-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-200 flex items-start gap-2.5"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{statusMsg}</span>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-200 flex items-start gap-2.5"
            >
              <ShieldOff className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div className="space-y-2">
                <p>{errorMsg}</p>
                {authUser && !isAdmin && (
                  <div className="flex flex-wrap gap-2">
                    {authUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase() && !emailVerified && (
                      <>
                        <button
                          type="button"
                          onClick={() => void resendVerification()}
                          className="rounded-md border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-100 hover:bg-amber-500/25"
                        >
                          Resend Verification Email
                        </button>
                        <button
                          type="button"
                          onClick={() => void refreshEmailVerification()}
                          className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-100 hover:bg-emerald-500/25"
                        >
                          <RefreshCw className="w-3 h-3" />
                          Refresh Verification Status
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => void adminLogout()}
                      className="rounded-md border border-red-500/40 bg-red-500/15 px-2.5 py-1 text-[11px] font-semibold text-red-100 hover:bg-red-500/25"
                    >
                      Sign Out Current Account
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {step === '2fa' && authUser && isAdmin ? (
            <form onSubmit={handleVerify2fa} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Two-Factor Authenticator Code (TOTP)
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                    placeholder="6-digit verification code"
                    className="w-full rounded-lg border border-slate-700 bg-[#050914] pl-9 pr-3 py-2.5 text-sm font-mono tracking-widest text-white focus:border-orange-500 focus:outline-none"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-orange-500 hover:bg-orange-600 py-2.5 text-xs font-semibold text-white transition-colors disabled:opacity-50"
              >
                {loading ? 'Verifying Code...' : 'Verify 2FA & Enter Control Center'}
              </button>
              <button
                type="button"
                onClick={() => void adminLogout()}
                className="w-full rounded-lg border border-slate-700 py-2 text-xs text-slate-300 hover:text-white"
              >
                Cancel &amp; Sign Out
              </button>
            </form>
          ) : (
            <form onSubmit={handleEmailLogin} className="mt-6 space-y-4">
              <div>
                <label htmlFor="admin-email" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Super Admin Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="admin-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={ADMIN_EMAIL}
                    className="w-full rounded-lg border border-slate-700 bg-[#050914] pl-9 pr-3 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="admin-password" className="block text-xs font-medium text-slate-300">
                    Password
                  </label>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void handleCeoPasswordReset()}
                    className="text-[11px] font-medium text-orange-400 hover:text-orange-300 disabled:opacity-50"
                  >
                    Forgot / Reset CEO Password
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="admin-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter administrator password"
                    className="w-full rounded-lg border border-slate-700 bg-[#050914] pl-9 pr-3 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-orange-500 hover:bg-orange-600 py-2.5 text-xs font-semibold text-white transition-colors disabled:opacity-50"
              >
                {loading ? 'Authenticating...' : 'Sign In as CEO – FleetMind'}
              </button>

              <div className="relative py-1">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-800" />
                </div>
                <div className="relative flex justify-center">
                  <span className="bg-[#0A1120] px-2 text-[10px] uppercase tracking-wider text-slate-500">
                    Or Verified SSO
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleLogin}
                className="w-full rounded-lg border border-slate-700 bg-[#050914] hover:border-slate-500 py-2.5 text-xs font-medium text-slate-200 transition-colors"
              >
                Continue with Authorized Google Account
              </button>
            </form>
          )}
        </div>
      </div>

      <p className="text-center text-[11px] text-slate-500">
        FleetMind Platform Governance · Session tokens stored in memory only
      </p>
    </div>
  );
};
