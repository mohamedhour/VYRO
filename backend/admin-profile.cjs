'use strict';

function normalizeProfileEmail(value) {
  return String(value ?? '').trim().toLowerCase();
}

function validateProfileName(value) {
  const name = String(value ?? '').trim();
  if (name.length < 2 || name.length > 150) return null;
  return name;
}

function validatePassword(value) {
  const password = String(value ?? '');
  return password.length >= 12 && password.length <= 128 && /[a-z]/i.test(password) && /\d/.test(password);
}

function sessionAuthVersion(session) {
  if (!session || typeof session !== 'object') return null;
  // Sessions issued before auth_version was introduced had no version claim.
  // Treat those as version zero so the additive migration does not sign out
  // every existing account; any incremented account version still revokes it.
  if (!Object.prototype.hasOwnProperty.call(session, 'authVersion')) return 0;
  const value = session.authVersion;
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function authVersionMatches(session, currentVersion) {
  const sessionVersion = sessionAuthVersion(session);
  if (currentVersion == null || !/^(?:0|[1-9]\d*)$/.test(String(currentVersion))) return false;
  const databaseVersion = Number(currentVersion);
  return sessionVersion !== null
    && Number.isSafeInteger(databaseVersion)
    && databaseVersion >= 0
    && sessionVersion === databaseVersion;
}

function profileImageKey(userId, filename) {
  return `admin-profile/${Number(userId)}/${filename}`;
}

function isOwnedProfileImageKey(key, userId) {
  const expectedPrefix = `admin-profile/${Number(userId)}/`;
  return typeof key === 'string' && key.startsWith(expectedPrefix) && /^[a-f0-9]{32}\.(jpg|png|webp)$/.test(key.slice(expectedPrefix.length));
}

module.exports = {
  isOwnedProfileImageKey,
  normalizeProfileEmail,
  profileImageKey,
  validatePassword,
  validateProfileName,
  sessionAuthVersion,
  authVersionMatches,
};
