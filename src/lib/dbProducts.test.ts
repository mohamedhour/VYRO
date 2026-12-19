import assert from 'node:assert/strict';
import test from 'node:test';
import { productFromApi, resolveProductColorHex } from './dbProducts.js';

test('resolves common English and French product color names to swatches', () => {
  assert.equal(resolveProductColorHex('Black'), '#171717');
  assert.equal(resolveProductColorHex('Obsidian Black'), '#17191f');
  assert.equal(resolveProductColorHex('blanc'), '#f8fafc');
  assert.equal(resolveProductColorHex('Crème'), '#f5ebdd');
  assert.equal(resolveProductColorHex('Rouge'), '#e11d48');
});

test('preserves valid explicit hex values and safely falls back for unknown names', () => {
  assert.equal(resolveProductColorHex('Mystery Color', '#123abc'), '#123abc');
  assert.equal(resolveProductColorHex('__proto__'), '#27272A');
  assert.equal(resolveProductColorHex('Mystery Color', 'url(javascript:alert(1))'), '#27272A');
});

test('normalizes relative color photo paths from database products', () => {
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { location: { origin: 'https://vyro.example' } },
  });
  const product = productFromApi({
    id: 'test-color-photo',
    name: 'Test piece',
    category_name: 'Hoodies',
    image_url: '/uploads/products/main.jpg',
    colors: [{ name: 'Blanc', hex: '#ffffff', image_url: '/uploads/products/white.jpg' }],
    sizes: ['M'],
    price_value: 100,
    stock: 1,
  });
  assert.equal(product.colors[0].imageUrl, 'https://vyro.example/uploads/products/white.jpg');
});
