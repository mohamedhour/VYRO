'use strict';

const { createHash } = require('node:crypto');

const CODE_PATTERN = /^[A-Z0-9][A-Z0-9_-]{1,31}$/;

function normalizePromoCode(value) {
  if (typeof value !== 'string') return '';
  return value.trim().toUpperCase();
}

function makeCustomerKey(identity) {
  return createHash('sha256').update(String(identity)).digest('hex');
}

function calculateDiscount(discountType, discountValue, subtotal) {
  const amount = Math.max(0, Math.floor(Number(subtotal) || 0));
  const value = Number(discountValue);
  if (!Number.isFinite(value) || value <= 0 || amount <= 0) return 0;
  const raw = discountType === 'percentage' ? Math.round(amount * value / 100) : Math.round(value);
  return Math.min(amount, Math.max(0, raw));
}

function validateDefinition(input) {
  const errors = {};
  const code = normalizePromoCode(input.code);
  const discountType = input.discountType;
  const discountValue = Number(input.discountValue);
  const optionalInteger = (value, field, maximum = 4294967295) => {
    if (value === '' || value === null || value === undefined) return null;
    const number = Number(value);
    if (!Number.isSafeInteger(number) || number < 1 || number > maximum) errors[field] = 'Enter a positive whole number.';
    return Number.isSafeInteger(number) && number >= 1 && number <= maximum ? number : null;
  };
  const minOrderAmount = input.minOrderAmount === '' || input.minOrderAmount === null || input.minOrderAmount === undefined ? 0 : Number(input.minOrderAmount);

  if (!CODE_PATTERN.test(code)) errors.code = 'Use 2–32 letters, numbers, hyphens, or underscores.';
  if (!['percentage', 'fixed'].includes(discountType)) errors.discountType = 'Choose a valid discount type.';
  if (!Number.isFinite(discountValue) || discountValue <= 0 || (discountType === 'percentage' && discountValue > 100) || (discountType === 'fixed' && (!Number.isInteger(discountValue) || discountValue > 4294967295))) {
    errors.discountValue = discountType === 'percentage' ? 'Enter a percentage greater than 0 and no more than 100.' : 'Enter a positive whole MAD amount.';
  }
  if (!Number.isSafeInteger(minOrderAmount) || minOrderAmount < 0 || minOrderAmount > 4294967295) errors.minOrderAmount = 'Enter a zero or positive whole MAD amount.';

  const parseDate = (value, field, endOfDay) => {
    if (value === '' || value === null || value === undefined) return null;
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      errors[field] = 'Enter a valid date.';
      return null;
    }
    const parsed = new Date(`${value}T00:00:00.000Z`);
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
      errors[field] = 'Enter a valid date.';
      return null;
    }
    return `${value} ${endOfDay ? '23:59:59' : '00:00:00'}`;
  };

  const startsAt = parseDate(input.startsAt, 'startsAt', false);
  const expiresAt = parseDate(input.expiresAt, 'expiresAt', true);
  if (startsAt && expiresAt && startsAt.slice(0, 10) > expiresAt.slice(0, 10)) errors.expiresAt = 'Expiration must be on or after the start date.';

  return {
    errors,
    value: {
      code,
      discountType,
      discountValue,
      maxTotalUses: optionalInteger(input.maxTotalUses, 'maxTotalUses'),
      maxUsesPerCustomer: optionalInteger(input.maxUsesPerCustomer, 'maxUsesPerCustomer'),
      minOrderAmount: Number.isSafeInteger(minOrderAmount) && minOrderAmount >= 0 ? minOrderAmount : 0,
      startsAt,
      expiresAt,
      isActive: input.isActive === true || input.isActive === 1 || input.isActive === '1',
    },
  };
}

function isPromoAvailable(promo, now = Date.now()) {
  if (!promo || !(Number(promo.is_active ?? promo.isActive) === 1 || promo.is_active === true || promo.isActive === true)) return false;
  const startsAt = promo.starts_at ?? promo.startsAt;
  const expiresAt = promo.expires_at ?? promo.expiresAt;
  if (startsAt) {
    const startTime = new Date(startsAt).getTime();
    if (!Number.isFinite(startTime) || startTime > now) return false;
  }
  if (expiresAt) {
    const expiryTime = new Date(expiresAt).getTime();
    if (!Number.isFinite(expiryTime) || expiryTime < now) return false;
  }
  return true;
}

function validateEligibility(promo, { subtotal, totalUses = 0, customerUses = 0, now = Date.now() }) {
  if (!promo || promo.deleted_at || promo.deletedAt) return 'This promo code is not valid.';
  if (!isPromoAvailable(promo, now)) return Number(promo.is_active ?? promo.isActive) === 1 ? 'This promo code is not currently available.' : 'This promo code is inactive.';
  if (Number(subtotal) < Number(promo.min_order_amount ?? promo.minOrderAmount ?? 0)) return 'The order does not meet this promo code’s minimum amount.';
  const maxTotalUses = promo.max_total_uses ?? promo.maxTotalUses;
  if (maxTotalUses !== null && maxTotalUses !== undefined && totalUses >= Number(maxTotalUses)) return 'This promo code has reached its usage limit.';
  const maxPerCustomer = promo.max_uses_per_customer ?? promo.maxUsesPerCustomer;
  if (maxPerCustomer !== null && maxPerCustomer !== undefined && customerUses >= Number(maxPerCustomer)) return 'You have reached this promo code’s per-customer use limit.';
  return null;
}

module.exports = { CODE_PATTERN, normalizePromoCode, makeCustomerKey, calculateDiscount, validateDefinition, isPromoAvailable, validateEligibility };
