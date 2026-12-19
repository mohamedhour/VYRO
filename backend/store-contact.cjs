'use strict';

const DEFAULT_WHATSAPP_NUMBER = '212774570023';

function normalizeWhatsAppNumber(value) {
  if (typeof value !== 'string') return null;
  const input = value.trim();
  if (!input || !/^[+\d\s().-]+$/.test(input)) return null;
  let digits = input.replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.length === 10 && digits.startsWith('0')) digits = `212${digits.slice(1)}`;
  if (!/^[1-9]\d{7,14}$/.test(digits)) return null;
  return digits;
}

module.exports = { DEFAULT_WHATSAPP_NUMBER, normalizeWhatsAppNumber };
