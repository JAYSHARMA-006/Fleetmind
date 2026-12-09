import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatSupabaseAuthError,
  getDefaultTabForRole,
  isTabPermittedForRole,
  normalizePublicRole,
  resolveAccountRole,
} from './authHelpers';

test('formatSupabaseAuthError returns meaningful messages for Supabase Auth errors', () => {
  assert.match(
    formatSupabaseAuthError({ code: 'user_already_exists', message: 'User already registered' }),
    /already exists/i
  );
  assert.match(
    formatSupabaseAuthError({ code: 'invalid_credentials', message: 'Invalid login credentials' }),
    /Invalid email or password/i
  );
  assert.match(
    formatSupabaseAuthError({ code: 'email_not_confirmed', message: 'Email not confirmed' }),
    /verify your email/i
  );
  assert.match(
    formatSupabaseAuthError({ message: 'Unsupported provider: provider is not enabled' }),
    /Supabase Authentication Providers/i
  );
  assert.match(
    formatSupabaseAuthError({ status: 429, message: 'Email rate limit exceeded' }),
    /Too many authentication attempts/i
  );
  assert.match(
    formatSupabaseAuthError(new TypeError('Failed to fetch')),
    /Network error/i
  );
});

test('resolveAccountRole preserves existing non-admin role and prevents client privilege escalation', () => {
  assert.equal(
    resolveAccountRole({
      existingRole: 'driver',
      pendingRole: 'transporter',
      adminConfirmed: false,
    }),
    'driver'
  );
  assert.equal(
    resolveAccountRole({
      existingRole: 'cargo_provider',
      pendingRole: 'driver',
      adminConfirmed: false,
    }),
    'cargo_provider'
  );
  assert.equal(
    resolveAccountRole({
      existingRole: 'super_admin',
      pendingRole: 'transporter',
      adminConfirmed: false,
    }),
    'transporter'
  );
  assert.equal(
    resolveAccountRole({
      existingRole: 'transporter',
      pendingRole: 'transporter',
      adminConfirmed: true,
    }),
    'super_admin'
  );
  assert.equal(normalizePublicRole('super_admin'), 'transporter');
});

test('role-based dashboard permissions strictly isolate driver, cargo_provider, and transporter tabs', () => {
  assert.equal(getDefaultTabForRole('driver'), 'driver_home');
  assert.equal(isTabPermittedForRole('driver', 'driver_home'), true);
  assert.equal(isTabPermittedForRole('driver', 'fleet'), false);
  assert.equal(isTabPermittedForRole('driver', 'expenses'), false);

  assert.equal(getDefaultTabForRole('cargo_provider'), 'cargo_home');
  assert.equal(isTabPermittedForRole('cargo_provider', 'cargo_home'), true);
  assert.equal(isTabPermittedForRole('cargo_provider', 'marketplace'), true);
  assert.equal(isTabPermittedForRole('cargo_provider', 'fleet'), false);
  assert.equal(isTabPermittedForRole('cargo_provider', 'drivers'), false);

  assert.equal(getDefaultTabForRole('transporter'), 'overview');
  assert.equal(isTabPermittedForRole('transporter', 'fleet'), true);
  assert.equal(isTabPermittedForRole('transporter', 'driver_home'), false);
  assert.equal(isTabPermittedForRole('transporter', 'cargo_home'), false);
});
