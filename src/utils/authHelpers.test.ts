import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatFirebaseAuthError,
  getDefaultTabForRole,
  isTabPermittedForRole,
  normalizePublicRole,
  resolveAccountRole,
} from './authHelpers';

test('formatFirebaseAuthError returns meaningful messages for key Firebase codes', () => {
  assert.match(
    formatFirebaseAuthError({ code: 'auth/email-already-in-use' }),
    /already exists/i
  );
  assert.match(
    formatFirebaseAuthError({ code: 'auth/invalid-credential' }),
    /Invalid email or password/i
  );
  assert.match(
    formatFirebaseAuthError({ code: 'auth/unauthorized-domain' }),
    /Authorized domains/i
  );
  assert.match(
    formatFirebaseAuthError({ code: 'auth/operation-not-allowed' }),
    /fleetmind-846a1/i
  );
  assert.match(
    formatFirebaseAuthError({ code: 'auth/account-exists-with-different-credential' }),
    /different sign-in method/i
  );
  assert.match(
    formatFirebaseAuthError({ code: 'auth/popup-blocked' }),
    /blocked/i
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
