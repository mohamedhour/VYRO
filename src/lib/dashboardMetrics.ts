export type InventoryStockRecord = { id: string | number; stock: number };

export type InventorySummary = {
  total: number;
  soldOut: number;
  critical: number;
  low: number;
  healthy: number;
};

export type AxisScale = {
  max: number;
  ticks: Array<{ value: number; position: number }>;
};

export function uniqueProductsById<T extends InventoryStockRecord>(products: readonly T[]): T[] {
  return [...new Map(products.map((product) => [String(product.id), product])).values()];
}

export function sortProductsByStockSeverity<T extends InventoryStockRecord>(products: readonly T[]): T[] {
  return uniqueProductsById(products).sort((a, b) => a.stock - b.stock || String(a.id).localeCompare(String(b.id)));
}

export function summarizeInventory(products: readonly InventoryStockRecord[]): InventorySummary {
  const summary: InventorySummary = { total: 0, soldOut: 0, critical: 0, low: 0, healthy: 0 };
  for (const product of uniqueProductsById(products)) {
    summary.total += 1;
    if (product.stock <= 0) summary.soldOut += 1;
    else if (product.stock <= 2) summary.critical += 1;
    else if (product.stock <= 5) summary.low += 1;
    else summary.healthy += 1;
  }
  return summary;
}

function niceStep(rawStep: number, integer: boolean): number {
  if (!Number.isFinite(rawStep) || rawStep <= 0) return 0;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const normalized = rawStep / magnitude;
  const factor = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 2.5 ? 2.5 : normalized <= 5 ? 5 : 10;
  const step = factor * magnitude;
  return integer ? Math.max(1, Math.ceil(step)) : step;
}

export function buildAxisScale(maxValue: number, integer = false): AxisScale {
  if (!Number.isFinite(maxValue) || maxValue <= 0) return { max: 0, ticks: [{ value: 0, position: 0 }] };

  const intervals = integer && maxValue < 4 ? Math.max(1, Math.ceil(maxValue)) : 4;
  const step = niceStep(maxValue / intervals, integer);
  const max = step * intervals;
  const ticks = Array.from({ length: intervals + 1 }, (_, index) => ({
    value: step * index,
    position: index / intervals,
  }));
  return { max, ticks };
}

export type PeriodComparison =
  | { kind: 'percentage'; value: number; direction: 'up' | 'down' }
  | { kind: 'new-activity' | 'no-current-activity' | 'no-activity' };

export function comparePeriods(current: number, previous: number): PeriodComparison {
  if (current <= 0 && previous <= 0) return { kind: 'no-activity' };
  if (current <= 0) return { kind: 'no-current-activity' };
  if (previous <= 0) return { kind: 'new-activity' };
  const value = ((current - previous) / previous) * 100;
  return { kind: 'percentage', value, direction: value >= 0 ? 'up' : 'down' };
}
