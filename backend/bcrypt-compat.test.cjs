'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const bcrypt = require('bcryptjs');
process.env.VYRO_SESSION_SECRET = require('node:crypto').randomBytes(48).toString('base64');
const app = require('./server.js');

test('backend verifies a synthetic bcrypt account hash and rejects an incorrect password', async () => {
  const syntheticHash = await bcrypt.hash('synthetic-test-password', 4);
  assert.equal(await app.locals.verifyPassword('synthetic-test-password', syntheticHash), true);
  assert.equal(await app.locals.verifyPassword('incorrect-synthetic-password', syntheticHash), false);
});

test('backend continues to verify legacy scrypt account hashes', async () => {
  const crypto = require('node:crypto');
  const salt = Buffer.from('00112233445566778899aabbccddeeff', 'hex');
  const key = await new Promise((resolve, reject) => crypto.scrypt('synthetic-legacy-password', salt, 64, { N: 16384, r: 8, p: 1 }, (error, value) => error ? reject(error) : resolve(value)));
  const legacyHash = `scrypt$16384$8$1$${salt.toString('hex')}$${Buffer.from(key).toString('hex')}`;
  assert.equal(await app.locals.verifyPassword('synthetic-legacy-password', legacyHash), true);
  assert.equal(await app.locals.verifyPassword('incorrect', legacyHash), false);
});
