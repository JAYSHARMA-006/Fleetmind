import type { AccountRole, UserRole } from '../types/fleet';

export const ALLOWED_PUBLIC_ROLES: readonly UserRole[] = [
  'transporter',
  'truck_owner',
  'driver',
  'cargo_provider',
];

const ROLE_TAB_ALLOWLIST: Record<UserRole, readonly string[]> = {
  driver: ['driver_home', 'notifications', 'settings'],
  cargo_provider: ['cargo_home', 'marketplace', 'gps', 'subscriptions', 'notifications', 'settings'],
  transporter: [
    'overview',
    'fleet',
    'drivers',
    'trips',
    'gps',
    'marketplace',
    'expenses',
    'fuel',
    'ai',
    'analytics',
    'subscriptions',
    'notifications',
    'settings',
  ],
  truck_owner: [
    'overview',
    'fleet',
    'drivers',
    'trips',
    'gps',
    'marketplace',
    'expenses',
    'fuel',
    'ai',
    'analytics',
    'subscriptions',
    'notifications',
    'settings',
  ],
};

export function normalizePublicRole(role: unknown, fallback: UserRole = 'transporter'): UserRole {
  if (typeof role === 'string' && (ALLOWED_PUBLIC_ROLES as readonly string[]).includes(role)) {
    return role as UserRole;
  }
  return fallback;
}

export function resolveAccountRole(params: {
  existingRole?: AccountRole | null;
  pendingRole?: unknown;
  adminConfirmed: boolean;
}): AccountRole {
  if (params.adminConfirmed) {
    return 'super_admin';
  }
  if (params.existingRole) {
    if (params.existingRole === 'super_admin') {
      return 'transporter';
    }
    return normalizePublicRole(params.existingRole, 'transporter');
  }
  return normalizePublicRole(params.pendingRole, 'transporter');
}

export function isTabPermittedForRole(role: UserRole, tabId: string): boolean {
  const allowed = ROLE_TAB_ALLOWLIST[role];
  return Boolean(allowed && allowed.includes(tabId));
}

export function getDefaultTabForRole(role: UserRole): string {
  return ROLE_TAB_ALLOWLIST[role][0] || 'overview';
}

export function formatSupabaseAuthError(error: unknown): string {
  const errObj = error as { code?: string; message?: string; status?: number } | null;
  const code = String(errObj?.code || '').toLowerCase();
  const msg = String(errObj?.message || (error instanceof Error ? error.message : '') || '').trim();
  const lower = msg.toLowerCase();

  if (
    code === 'user_already_exists' ||
    code === 'email_exists' ||
    lower.includes('user already registered') ||
    lower.includes('already exists')
  ) {
    return 'An account with this email already exists. Please sign in or reset your password instead.';
  }

  if (
    code === 'invalid_credentials' ||
    lower.includes('invalid login credentials') ||
    lower.includes('invalid email or password')
  ) {
    return 'Invalid email or password. Please check your credentials and try again.';
  }

  if (code === 'email_not_confirmed' || lower.includes('email not confirmed')) {
    return 'Please verify your email address using the confirmation link sent to your inbox before signing in.';
  }

  if (code === 'weak_password' || lower.includes('password should be at least')) {
    return 'Password is too weak. Use at least 6 characters with letters and numbers.';
  }

  if (code === 'validation_failed' && lower.includes('email')) {
    return 'Please enter a valid email address.';
  }

  if (
    code === 'over_request_rate_limit' ||
    code === 'over_email_send_rate_limit' ||
    errObj?.status === 429 ||
    lower.includes('rate limit') ||
    lower.includes('too many requests')
  ) {
    return 'Too many authentication attempts detected. Please wait a minute before trying again.';
  }

  if (
    code === 'oauth_provider_not_supported' ||
    code === 'provider_disabled' ||
    lower.includes('provider is not enabled')
  ) {
    return 'Google OAuth is not enabled yet in Supabase Authentication Providers. Please enable Google in your Supabase Dashboard.';
  }

  if (lower.includes('redirect_to') || lower.includes('redirect url')) {
    return 'OAuth or reset redirect URL is not allowlisted yet in Supabase Authentication URL Configuration.';
  }

  if (lower.includes('failed to fetch') || lower.includes('networkerror') || lower.includes('network')) {
    return 'Network error while contacting Supabase Authentication. Please verify your internet connection and Supabase URL.';
  }

  if (code === 'otp_expired' || lower.includes('expired') || lower.includes('invalid token')) {
    return 'This verification or password reset link has expired or already been used. Please request a new one.';
  }

  if (code === 'user_banned' || lower.includes('banned')) {
    return 'This account has been disabled. Please contact support@fleetmind.in.';
  }

  return msg || 'Authentication failed. Please try again.';
}
