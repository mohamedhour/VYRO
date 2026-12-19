'use strict';

const DEFAULT_DROP_CAMPAIGN = Object.freeze({
  enabled: false,
  kicker: 'VYRO FASHION · NEW DROP',
  title: 'VYRO FW26 Cyber-Street Drop',
  subtitle: '',
  countdownEnabled: false,
  targetAt: '',
  productIds: [],
});

function normalizeDropCampaign(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { ...DEFAULT_DROP_CAMPAIGN };
  const targetAt = typeof value.targetAt === 'string'
    ? value.targetAt.trim()
    : DEFAULT_DROP_CAMPAIGN.targetAt;
  const productIds = Array.isArray(value.productIds)
    ? [...new Set(value.productIds.filter((id) => typeof id === 'string').map((id) => id.trim()).filter(Boolean))].slice(0, 30)
    : [];
  return {
    enabled: typeof value.enabled === 'boolean' ? value.enabled : DEFAULT_DROP_CAMPAIGN.enabled,
    kicker: typeof value.kicker === 'string' ? value.kicker.trim() : DEFAULT_DROP_CAMPAIGN.kicker,
    title: typeof value.title === 'string' ? value.title.trim() : DEFAULT_DROP_CAMPAIGN.title,
    subtitle: typeof value.subtitle === 'string' ? value.subtitle.trim() : DEFAULT_DROP_CAMPAIGN.subtitle,
    countdownEnabled: typeof value.countdownEnabled === 'boolean' ? value.countdownEnabled : DEFAULT_DROP_CAMPAIGN.countdownEnabled,
    targetAt,
    productIds,
  };
}

function validateDropCampaign(input, now = Date.now()) {
  const data = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  const campaign = normalizeDropCampaign(data);
  const errors = {};

  for (const [key, label, maxLength] of [
    ['kicker', 'Eyebrow', 80],
    ['title', 'Title', 100],
    ['subtitle', 'Subtitle', 180],
  ]) {
    if (!campaign[key]) errors[key] = `${label} is required.`;
    else if (campaign[key].length > maxLength) errors[key] = `${label} must be ${maxLength} characters or fewer.`;
  }

  if (typeof data.enabled !== 'boolean') errors.enabled = 'Choose whether the drop banner is visible.';
  if (typeof data.countdownEnabled !== 'boolean') errors.countdownEnabled = 'Choose whether the countdown is visible.';
  if (Object.prototype.hasOwnProperty.call(data, 'productIds') && !Array.isArray(data.productIds)) errors.productIds = 'Choose valid products for this campaign.';
  else if (Array.isArray(data.productIds) && (data.productIds.length > 30 || data.productIds.some((id) => typeof id !== 'string' || !id.trim() || id.length > 191))) errors.productIds = 'Choose up to 30 valid products.';
  if (campaign.enabled && campaign.productIds.length === 0) errors.productIds = 'Select at least one catalog product before enabling the drop.';
  if (campaign.targetAt && !Number.isFinite(Date.parse(campaign.targetAt))) errors.targetAt = 'Enter a valid drop date and time.';
  if (campaign.enabled && campaign.countdownEnabled && !campaign.targetAt) errors.targetAt = 'A date and time are required when the countdown is enabled.';
  if (campaign.countdownEnabled && campaign.targetAt && Date.parse(campaign.targetAt) <= now) errors.targetAt = 'The drop date and time must be in the future.';
  if (campaign.targetAt && Number.isFinite(Date.parse(campaign.targetAt))) campaign.targetAt = new Date(campaign.targetAt).toISOString();

  return { campaign, errors };
}

module.exports = { DEFAULT_DROP_CAMPAIGN, normalizeDropCampaign, validateDropCampaign };
