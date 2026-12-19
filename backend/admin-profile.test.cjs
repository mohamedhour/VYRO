'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  isOwnedProfileImageKey,
  normalizeProfileEmail,
  profileImageKey,
  validatePassword,
  validateProfileName,
  sessionAuthVersion,
  authVersionMatches,
} = require('./admin-profile.cjs');

test('normalizes account email and accepts bounded display names', () => {
  assert.equal(normalizeProfileEmail('  Admin@Example.com '), 'admin@example.com');
  assert.equal(validateProfileName('  VYRO Admin  '), 'VYRO Admin');
  assert.equal(validateProfileName(' '), null);
  assert.equal(validateProfileName('x'.repeat(151)), null);
});

test('requires a strong new password without transforming it', () => {
  assert.equal(validatePassword('StrongPass123'), true);
  assert.equal(validatePassword('short1A'), false);
  assert.equal(validatePassword('letterswithoutdigits'), false);
  assert.equal(validatePassword('A'.repeat(129) + '1'), false);
});

test('scopes stored avatar object keys to one account', () => {
  const key = profileImageKey(27, 'a'.repeat(32) + '.webp');
  assert.equal(isOwnedProfileImageKey(key, 27), true);
  assert.equal(isOwnedProfileImageKey(key, 28), false);
  assert.equal(isOwnedProfileImageKey('admin-profile/27/../../secret.png', 27), false);
});

test('preserves legacy version-zero sessions and rejects stale or malformed versions', () => {
  assert.equal(sessionAuthVersion({ userId: 7 }), 0);
  assert.equal(authVersionMatches({ userId: 7 }, 0), true);
  assert.equal(authVersionMatches({ userId: 7, authVersion: 0 }, 0), true);
  assert.equal(authVersionMatches({ userId: 7, authVersion: 0 }, 1), false);
  assert.equal(authVersionMatches({ userId: 7, authVersion: -1 }, 0), false);
  assert.equal(authVersionMatches({ userId: 7, authVersion: '0' }, 0), false);
  assert.equal(authVersionMatches({ userId: 7, authVersion: 0 }, 'invalid'), false);
  assert.equal(authVersionMatches({ userId: 7, authVersion: 0 }, null), false);
});
