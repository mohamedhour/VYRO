'use strict';

const assert = require('node:assert/strict');
const rules = require('../backend/promoRules.cjs');

assert.equal(rules.normalizePromoCode('  vyro-25  '), 'VYRO-25');
assert.equal(rules.calculateDiscount('percentage', 15, 1001), 150);
assert.equal(rules.calculateDiscount('fixed', 250, 100), 100, 'fixed amount is capped at subtotal');
assert.equal(rules.calculateDiscount('fixed', 250, 700), 250);
assert.equal(rules.validateDefinition({ code: 'OK-25', discountType: 'percentage', discountValue: 25, minOrderAmount: 0, isActive: true }).errors.code, undefined);
assert.ok(rules.validateDefinition({ code: 'bad code', discountType: 'percentage', discountValue: 110, minOrderAmount: -1 }).errors.code);
assert.ok(rules.validateDefinition({ code: 'VALID', discountType: 'fixed', discountValue: 25.5, minOrderAmount: 0 }).errors.discountValue);
assert.ok(rules.validateDefinition({ code: 'VALID', discountType: 'percentage', discountValue: 10, startsAt: '2026-12-12', expiresAt: '2026-12-10' }).errors.expiresAt);

const active = { is_active: 1, min_order_amount: 500, max_total_uses: 3, max_uses_per_customer: 1 };
assert.equal(rules.validateEligibility(active, { subtotal: 500, totalUses: 0, customerUses: 0, now: Date.UTC(2026, 11, 10) }), null);
assert.match(rules.validateEligibility(active, { subtotal: 499, now: Date.UTC(2026, 11, 10) }), /minimum/i);
assert.match(rules.validateEligibility(active, { subtotal: 500, totalUses: 3, now: Date.UTC(2026, 11, 10) }), /usage limit/i);
assert.match(rules.validateEligibility(active, { subtotal: 500, customerUses: 1, now: Date.UTC(2026, 11, 10) }), /customer/i);
assert.match(rules.validateEligibility({ ...active, is_active: 0 }, { subtotal: 500, now: Date.UTC(2026, 11, 10) }), /inactive/i);
assert.match(rules.validateEligibility({ ...active, starts_at: '2026-12-11 00:00:00' }, { subtotal: 500, now: Date.UTC(2026, 11, 10) }), /available/i);
assert.match(rules.validateEligibility({ ...active, expires_at: '2026-12-09 23:59:59' }, { subtotal: 500, now: Date.UTC(2026, 11, 10) }), /available/i);
assert.equal(rules.isPromoAvailable({ is_active: 1, starts_at: 'not-a-date' }, Date.UTC(2026, 11, 10)), false);

console.log('PASS: normalization, discount calculation, definition validation, date windows, minimum order, and use limits.');
