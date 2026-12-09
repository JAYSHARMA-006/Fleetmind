import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, X } from 'lucide-react';
import { useFleet } from '../context/FleetContext';
import type { UserRole } from '../types/fleet';

interface AuthModalProps {
  open: boolean;
  initialMode?: 'login' | 'register';
  onClose: () => void;
}

const ROLE_OPTIONS: { value: UserRole; label: string; hint: string }[] = [
  { value: 'transporter', label: 'Transporter', hint: 'Manage fleets, drivers, trips, expenses & AI tools' },
  { value: 'truck_owner', label: 'Truck Owner', hint: 'List trucks, match return loads & track profitability' },
  { value: 'driver', label: 'Driver', hint: 'View assigned trips, update status & upload e-POD' },
  { value: 'cargo_provider', label: 'Business / Cargo Provider', hint: 'Post loads, book verified trucks & track cargo' },
];

export const AuthModal: React.FC<AuthModalProps> = ({ open, initialMode = 'login', onClose }) => {
  const {
    loginWithGoogle,
    loginWithEmail,
    registerWithEmail,
    requestPasswordReset,
    enterDemoMode,
  } = useFleet();

  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(initialMode);
  const [role, setRole] = useState<UserRole>('transporter');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Jaipur');
  const [error, setError] = useState('');
  const [duplicateEmailDetected, setDuplicateEmailDetected] = useState(false);
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError('');
      setDuplicateEmailDetected(false);
      setInfo('');
      setShowPassword(false);
    }
  }, [open, initialMode]);

  if (!open) return null;

  const handleGoogle = async () => {
    setError('');
    setDuplicateEmailDetected(false);
    setInfo('');
    setBusy(true);
    try {
      await loginWithGoogle(role);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setDuplicateEmailDetected(false);
    setInfo('');

    const trimmedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'forgot') {
        await requestPasswordReset(trimmedEmail);
        setInfo(`Password reset link sent to ${trimmedEmail}. Check your inbox and spam folder.`);
      } else if (mode === 'login') {
        if (password.length < 6) {
          setError('Password must be at least 6 characters.');
          setBusy(false);
          return;
        }
        await loginWithEmail(trimmedEmail, password);
        onClose();
      } else {
        if (displayName.trim().length < 2) {
          setError('Please enter your full name (at least 2 characters).');
          setBusy(false);
          return;
        }
        if (password.length < 6) {
          setError('Password must be at least 6 characters.');
          setBusy(false);
          return;
        }
        await registerWithEmail({
          email: trimmedEmail,
          password,
          displayName: displayName.trim(),
          companyName: companyName.trim() || `${displayName.trim()} Logistics`,
          phone: phone.trim(),
          city: city.trim() || 'Jaipur',
          role,
        });
        onClose();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Action failed.';
      setError(msg);
      if (mode === 'register' && /already exists/i.test(msg)) {
        setDuplicateEmailDetected(true);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-[#0B1324] p-6 sm:p-7 text-slate-100 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <span className="rounded-lg bg-white px-2 py-1 shadow-sm inline-flex items-center justify-center shrink-0">
              <img
                src="/assets/aistudio/FleetMind_Logistics_Logo_d2afd695.png"
                alt="FleetMind Logo"
                className="h-8 w-auto object-contain"
              />
            </span>
            <div>
              <h2 id="auth-modal-title" className="text-xl font-bold text-white font-display">
                {mode === 'login'
                  ? 'Sign in to FleetMind'
                  : mode === 'register'
                  ? 'Create your FleetMind account'
                  : 'Reset password'}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">Smarter Logistics. Stronger India.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="mt-4 flex gap-1 rounded-lg bg-[#070D1A] p-1 border border-slate-800">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
              setDuplicateEmailDetected(false);
              setInfo('');
            }}
            className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition-colors ${
              mode === 'login' ? 'bg-orange-500 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
              setDuplicateEmailDetected(false);
              setInfo('');
            }}
            className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition-colors ${
              mode === 'register' ? 'bg-orange-500 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Register
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('forgot');
              setError('');
              setDuplicateEmailDetected(false);
              setInfo('');
            }}
            className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition-colors ${
              mode === 'forgot' ? 'bg-orange-500 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Forgot Password
          </button>
        </div>

        {mode !== 'forgot' && (
          <div className="mt-4">
            <label className="block text-xs font-medium text-slate-300 mb-2">
              {mode === 'register'
                ? 'Select Account Role'
                : 'Account Role (only used for first-time Google Sign-In)'}
            </label>
            <div className="grid grid-cols-2 gap-2">
              {ROLE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setRole(opt.value)}
                  className={`rounded-lg border p-2.5 text-left transition-colors ${
                    role === opt.value
                      ? 'border-orange-500 bg-orange-500/10 text-white'
                      : 'border-slate-800 bg-[#070D1A] text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <p className="text-xs font-semibold">{opt.label}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">{opt.hint}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5" noValidate>
          {mode === 'register' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-medium text-slate-300 mb-1">
                    Full Name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Rajesh Sharma"
                    className="w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="auth-company" className="block text-xs font-medium text-slate-300 mb-1">
                    Company / Fleet Name
                  </label>
                  <input
                    id="auth-company"
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Bharat Corridors"
                    className="w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="auth-phone" className="block text-xs font-medium text-slate-300 mb-1">
                    Phone Number
                  </label>
                  <input
                    id="auth-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98290 44120"
                    className="w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="auth-city" className="block text-xs font-medium text-slate-300 mb-1">
                    Primary Hub City
                  </label>
                  <input
                    id="auth-city"
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Jaipur"
                    className="w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-medium text-slate-300 mb-1">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.in"
              className="w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
            />
          </div>

          {mode !== 'forgot' && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="auth-password" className="block text-xs font-medium text-slate-300">
                  Password
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setError('');
                      setDuplicateEmailDetected(false);
                      setInfo('');
                    }}
                    className="text-[11px] font-medium text-orange-400 hover:text-orange-300"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 pr-10 text-sm text-white focus:border-orange-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          {error && (
            <div
              className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300 space-y-2"
              role="alert"
            >
              <p>{error}</p>
              {duplicateEmailDetected && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                    setDuplicateEmailDetected(false);
                  }}
                  className="rounded-md bg-orange-500 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-orange-600"
                >
                  Sign In with {email.trim()} Instead
                </button>
              )}
            </div>
          )}
          {info && (
            <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300" role="status">
              {info}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-orange-500 py-2.5 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-60 transition-colors"
          >
            {busy
              ? 'Please wait...'
              : mode === 'login'
              ? 'Sign In'
              : mode === 'register'
              ? 'Create Account & Send Verification'
              : 'Send Password Reset Email'}
          </button>
        </form>

        {mode !== 'forgot' && (
          <div className="mt-4 space-y-2.5 border-t border-slate-800 pt-4">
            <button
              type="button"
              disabled={busy}
              onClick={handleGoogle}
              className="w-full rounded-lg border border-slate-700 bg-[#070D1A] py-2.5 text-sm font-semibold text-white hover:border-orange-500/50 transition-colors"
            >
              Continue with Google
            </button>
            <button
              type="button"
              onClick={() => {
                enterDemoMode(role);
                onClose();
              }}
              className="w-full rounded-lg border border-slate-800 bg-slate-900/50 py-2 text-xs font-medium text-slate-300 hover:text-white hover:border-slate-700 transition-colors"
            >
              Preview Clean Workspace ({role.replace('_', ' ')})
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
