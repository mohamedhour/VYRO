'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { DEFAULT_DROP_CAMPAIGN, normalizeDropCampaign, validateDropCampaign } = require('./drop-campaign.cjs');

test('uses safe defaults when no saved campaign exists', () => {
  assert.deepEqual(normalizeDropCampaign(null), { ...DEFAULT_DROP_CAMPAIGN });
  assert.equal(DEFAULT_DROP_CAMPAIGN.enabled, false);
  assert.equal(DEFAULT_DROP_CAMPAIGN.countdownEnabled, false);
  assert.equal(DEFAULT_DROP_CAMPAIGN.targetAt, '');
  assert.deepEqual(DEFAULT_DROP_CAMPAIGN.productIds, []);
});

test('validates and normalizes editable campaign fields and date', () => {
  const { campaign, errors } = validateDropCampaign({
    enabled: true,
    kicker: '  NEXT DROP  ',
    title: ' VYRO FW26 ',
    subtitle: ' New collection ',
    countdownEnabled: true,
    targetAt: '2027-02-01T12:30',
    productIds: ['product-1', 'product-2', 'product-1'],
  });
  assert.deepEqual(errors, {});
  assert.equal(campaign.kicker, 'NEXT DROP');
  assert.equal(campaign.title, 'VYRO FW26');
  assert.equal(Date.parse(campaign.targetAt), Date.parse('2027-02-01T12:30'));
  assert.deepEqual(campaign.productIds, ['product-1', 'product-2']);
});

test('rejects invalid fields and requires a date for an enabled countdown', () => {
  const { errors } = validateDropCampaign({
    enabled: true,
    kicker: '',
    title: 'x'.repeat(101),
    subtitle: 'A valid subtitle',
    countdownEnabled: true,
    targetAt: '',
    productIds: ['product-1'],
  });
  assert.ok(errors.kicker);
  assert.ok(errors.title);
  assert.ok(errors.targetAt);
});

test('allows an empty target date when the countdown is disabled', () => {
  const { campaign, errors } = validateDropCampaign({
    enabled: true,
    kicker: 'NEW DROP',
    title: 'VYRO Drop',
    subtitle: 'Coming soon',
    countdownEnabled: false,
    targetAt: '',
    productIds: ['product-1'],
  });
  assert.deepEqual(errors, {});
  assert.equal(campaign.targetAt, '');
});

test('rejects an enabled drop without catalog products', () => {
  const { errors } = validateDropCampaign({
    enabled: true,
    kicker: 'NEW DROP',
    title: 'VYRO Drop',
    subtitle: 'Coming soon',
    countdownEnabled: false,
    targetAt: '',
    productIds: [],
  });
  assert.ok(errors.productIds);
});

test('rejects expired countdowns and accepts future countdowns against a fixed clock', () => {
  const base = {
    enabled: true,
    kicker: 'NEW DROP',
    title: 'VYRO Drop',
    subtitle: 'Coming soon',
    countdownEnabled: true,
    productIds: ['product-1'],
  };
  assert.ok(validateDropCampaign({ ...base, targetAt: '2026-12-01T12:00:00.000Z' }, Date.parse('2026-12-02T00:00:00.000Z')).errors.targetAt);
  assert.deepEqual(validateDropCampaign({ ...base, targetAt: '2026-12-03T12:00:00.000Z' }, Date.parse('2026-12-02T00:00:00.000Z')).errors, {});
});
