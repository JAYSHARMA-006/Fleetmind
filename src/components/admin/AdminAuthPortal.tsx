import React, { useEffect, useState } from 'react';
import { ArrowLeft, KeyRound, Lock, Mail, ShieldOff, Sparkles } from 'lucide-react';
import { useFleet } from '../../context/FleetContext';
import { ADMIN_EMAIL } from '../../lib/firebase';

interface AdminAuthPortalProps {
  onGoMain: () => void;
}

export const AdminAuthPortal: React.FC<AdminAuthPortalProps> = ({ onGoMain }) => {
  const {
    firebaseUser,
    isAdmin,
    adminSessionToken,
    admin2faVerified,
    loginWithEmail,
    loginWithGoogle,
    establishAdminServerSession,
    verifyAdmin2fa,
    adminLogout,
    enterAdminSandbox,
  } = useFleet();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [step, setStep] = useState<'login' | '2fa'>('login');

  useEffect(() => {
    let active = true;
    const syncSession = async () => {
      if (!firebaseUser) {
        setStep('login');
        return;
      }
      if (!isAdmin) {
        if (firebaseUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase() && !firebaseUser.emailVerified) {
          setErrorMsg(
            `Email verification required for ${firebaseUser.email}. Please verify your email address before accessing the CEO Dashboard.`
          );
        } else {
          setErrorMsg(
            `Access denied for ${firebaseUser.email || 'this account'}. Only authorized Super Administrators (${ADMIN_EMAIL}) can enter this control center.`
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
  }, [firebaseUser, isAdmin, adminSessionToken, admin2faVerified, establishAdminServerSession]);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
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
    setLoading(true);
    try {
      await loginWithGoogle('transporter');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Google Sign-In failed.');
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
              <p className="text-xs text-slate-400">CEO & Platform Operations Control Center</p>
            </div>
          </div>

          <div className="mt-5 rounded-xl border border-slate-800 bg-[#050914] px-3.5 py-2.5 text-[11px] text-slate-400">
            Authorized administrators only. Public registration is disabled on this portal. Every administrative read and write is permanently audit-logged.
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-200 flex items-start gap-2.5"
            >
              <ShieldOff className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div className="space-y-2">
                <p>{errorMsg}</p>
                {firebaseUser && !isAdmin && (
                  <button
                    type="button"
                    onClick={() => void adminLogout()}
                    className="rounded-md border border-red-500/40 bg-red-500/15 px-2.5 py-1 text-[11px] font-semibold text-red-100 hover:bg-red-500/25"
                  >
                    Sign Out Non-Admin Account
                  </button>
                )}
              </div>
            </div>
          )}

          {step === '2fa' && firebaseUser && isAdmin ? (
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
                Cancel & Sign Out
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
                    placeholder="admin@fleetmind.in"
                    className="w-full rounded-lg border border-slate-700 bg-[#050914] pl-9 pr-3 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="admin-password" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Password
                </label>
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
                {loading ? 'Authenticating...' : 'Sign In as Super Admin'}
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

          <div className="mt-6 pt-5 border-t border-slate-800">
            <button
              type="button"
              onClick={enterAdminSandbox}
              className="w-full flex items-center justify-center gap-2 rounded-lg border border-orange-500/40 bg-orange-500/10 hover:bg-orange-500/20 py-2.5 text-xs font-semibold text-orange-300 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Preview Clean CEO Control Center
            </button>
            <p className="mt-2 text-[10px] text-center text-slate-500">
              Explores all 15 executive governance modules with zero sample data without altering live records.
            </p>
          </div>
        </div>
      </div>

      <p className="text-center text-[11px] text-slate-500">
        FleetMind Platform Governance · Session tokens stored in memory only
      </p>
    </div>
  );
};
