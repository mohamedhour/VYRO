'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { DEFAULT_WHATSAPP_NUMBER, normalizeWhatsAppNumber } = require('./store-contact.cjs');

test('normalizes international WhatsApp numbers to wa.me digits', () => {
  assert.equal(normalizeWhatsAppNumber('+212 6 12-34-56-78'), '212612345678');
  assert.equal(normalizeWhatsAppNumber('00212612345678'), '212612345678');
  assert.equal(normalizeWhatsAppNumber('0612345678'), '212612345678');
});

test('rejects incomplete, oversized, and non-phone input', () => {
  assert.equal(normalizeWhatsAppNumber('123456'), null);
  assert.equal(normalizeWhatsAppNumber('21261234567890123'), null);
  assert.equal(normalizeWhatsAppNumber('2126123abc5678'), null);
  assert.equal(normalizeWhatsAppNumber(''), null);
});

test('keeps the current public number as a safe fallback', () => {
  assert.equal(DEFAULT_WHATSAPP_NUMBER, '212774570023');
});
