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

export function formatFirebaseAuthError(error: unknown): string {
  const code = (error as { code?: string })?.code || '';
  switch (code) {
    case 'auth/operation-not-allowed':
      return 'This sign-in method is not enabled yet in Firebase Console (Authentication → Sign-in method). Please enable Email/Password and Google providers for project fleetmind-846a1.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized in Firebase Console yet. Add this domain under Firebase Console → Authentication → Settings → Authorized domains.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Duplicate registration is blocked—please sign in or reset your password instead.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact support@fleetmind.in.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please check your credentials and try again.';
    case 'auth/weak-password':
      return 'Password is too weak. Use at least 6 characters with letters and numbers.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completing authentication.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google sign-in popup. Please allow popups for this site and try again.';
    case 'auth/cancelled-popup-request':
      return 'Another Google sign-in popup is already open. Please complete or close it first.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in method. Sign in with your original method first.';
    case 'auth/too-many-requests':
      return 'Too many attempts detected. Please wait a few minutes before trying again.';
    case 'auth/network-request-failed':
      return 'Network error while contacting Firebase Authentication. Please check your internet connection and retry.';
    case 'auth/requires-recent-login':
      return 'For security, please sign out and sign back in before completing this action.';
    case 'auth/expired-action-code':
    case 'auth/invalid-action-code':
      return 'This verification or password reset link has expired or already been used. Please request a new one.';
    default:
      return error instanceof Error ? error.message : 'Authentication failed. Please try again.';
  }
}
