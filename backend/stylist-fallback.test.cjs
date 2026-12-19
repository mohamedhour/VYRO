'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { buildStylistFallbackReply, isCatalogLookupQuestion } = require('./stylist-fallback.cjs');

const catalog = [
  { name: 'VYRO Hoodie', category: 'Hoodies', price: 690, stock: 4, sizes: '["S","M"]', colors: '[{"name":"Black"}]' },
  { name: 'Sold Out Tee', category: 'Tees', price: 199, stock: 0, sizes: ['M'], colors: ['White'] },
];

test('lists only in-stock catalog items with their real prices', () => {
  const reply = buildStylistFallbackReply('What products are available?', catalog);
  assert.match(reply, /VYRO Hoodie/);
  assert.match(reply, /MAD 690/);
  assert.doesNotMatch(reply, /Sold Out Tee/);
});

test('answers a named product size question from catalog values', () => {
  const reply = buildStylistFallbackReply('What sizes and colors does VYRO Hoodie have?', catalog);
  assert.match(reply, /S, M/);
  assert.match(reply, /Black/);
});

test('uses the requested language for fallback responses', () => {
  assert.match(buildStylistFallbackReply('produits disponibles', catalog, 'fr'), /actuellement disponibles/);
  assert.match(buildStylistFallbackReply('منتوجات متوفرة', catalog, 'ary'), /المنتوجات المتوفرة/);
});

test('does not invent available products for an empty catalog', () => {
  const reply = buildStylistFallbackReply('list products', []);
  assert.match(reply, /no products marked in stock/);
  assert.doesNotMatch(reply, /MAD 690/);
});

test('routes factual product questions to the fast catalog answer', () => {
  assert.equal(isCatalogLookupQuestion('What products are available?'), true);
  assert.equal(isCatalogLookupQuestion('What sizes and colors does VYRO Hoodie have?'), true);
  assert.equal(isCatalogLookupQuestion('شنو كاين من منتوجات وشحال الثمن؟'), true);
});

test('keeps open-ended outfit advice on the Gemini path', () => {
  assert.equal(isCatalogLookupQuestion('Suggest a comfortable school outfit for my child.'), false);
});
