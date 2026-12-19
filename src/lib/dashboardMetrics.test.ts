import assert from 'node:assert/strict';
import test from 'node:test';
import { buildAxisScale, comparePeriods, sortProductsByStockSeverity, summarizeInventory } from './dashboardMetrics';

test('zero chart data produces exactly one zero tick', () => {
  assert.deepEqual(buildAxisScale(0), { max: 0, ticks: [{ value: 0, position: 0 }] });
  assert.deepEqual(buildAxisScale(0, true), { max: 0, ticks: [{ value: 0, position: 0 }] });
});

test('revenue scale uses increasing, readable ticks and covers observed values', () => {
  for (const value of [1, 2.5, 13, 1600, 87500]) {
    const scale = buildAxisScale(value);
    assert.ok(scale.max >= value);
    assert.equal(scale.ticks[0].value, 0);
    assert.equal(scale.ticks.at(-1)?.value, scale.max);
    assert.ok(scale.ticks.every((tick, index) => index === 0 || tick.value > scale.ticks[index - 1].value));
  }
});

test('order axis ticks remain whole numbers for small and large counts', () => {
  for (const value of [1, 2, 3, 9, 250]) {
    const scale = buildAxisScale(value, true);
    assert.ok(scale.max >= value);
    assert.ok(scale.ticks.every((tick) => Number.isInteger(tick.value)));
  }
});

test('period comparisons avoid percentages when either period has no activity', () => {
  assert.deepEqual(comparePeriods(0, 0), { kind: 'no-activity' });
  assert.deepEqual(comparePeriods(300, 0), { kind: 'new-activity' });
  assert.deepEqual(comparePeriods(0, 300), { kind: 'no-current-activity' });
  assert.deepEqual(comparePeriods(150, 100), { kind: 'percentage', value: 50, direction: 'up' });
  assert.deepEqual(comparePeriods(50, 100), { kind: 'percentage', value: -50, direction: 'down' });
});

test('inventory status buckets are mutually exclusive and total unique catalog products', () => {
  const summary = summarizeInventory([
    { id: 'sold', stock: 0 },
    { id: 'critical', stock: 1 },
    { id: 'critical-2', stock: 2 },
    { id: 'low', stock: 3 },
    { id: 'low-2', stock: 5 },
    { id: 'healthy', stock: 6 },
    { id: 'healthy-2', stock: 99 },
    { id: 'healthy-2', stock: 99 },
  ]);
  assert.deepEqual(summary, { total: 7, soldOut: 1, critical: 2, low: 2, healthy: 2 });
  assert.equal(summary.soldOut + summary.critical + summary.low + summary.healthy, summary.total);
});

test('all in-stock products belong only to the healthy bucket', () => {
  const summary = summarizeInventory([
    { id: 1, stock: 6 },
    { id: 2, stock: 18 },
    { id: 3, stock: 200 },
  ]);
  assert.deepEqual(summary, { total: 3, soldOut: 0, critical: 0, low: 0, healthy: 3 });
});

test('stock watch sorting prioritizes sold out, then critical, then low stock', () => {
  const sorted = sortProductsByStockSeverity([
    { id: 'low', stock: 4 },
    { id: 'healthy', stock: 7 },
    { id: 'critical', stock: 2 },
    { id: 'sold', stock: 0 },
    { id: 'low', stock: 4 },
  ]);
  assert.deepEqual(sorted.map((product) => product.id), ['sold', 'critical', 'low', 'healthy']);
});
