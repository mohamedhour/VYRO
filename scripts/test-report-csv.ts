import assert from 'node:assert/strict';
import { reportFilename, serializeCsvReport } from '../src/lib/reportCsv';

const fixtures = [
  {
    type: 'Sales',
    sections: [
      { title: 'Sales summary', headers: ['Metric', 'Value', 'Unit'], rows: [['Revenue', 2450, 'MAD'], ['Orders', 2, 'orders'], ['Average order value', 1225, 'MAD']] },
      { title: 'Daily sales', headers: ['Date', 'Orders', 'Revenue (MAD)'], rows: [['2026-12-10', 2, 2450]] },
    ],
  },
  { type: 'Orders', sections: [{ headers: ['Order number', 'Date', 'Status', 'Total (MAD)', 'Customer'], rows: [['VYRO-TEST-01', '2026-12-10', 'confirmed', 1225, 'Test Customer']] }] },
  { type: 'Inventory', sections: [{ headers: ['Product', 'SKU', 'Stock quantity', 'Stock status', 'Unit price (MAD)'], rows: [['Test Jacket', '', 4, 'Low stock', 850]] }] },
  { type: 'Product Performance', sections: [{ headers: ['Rank', 'Product', 'Units sold', 'Revenue (MAD)'], rows: [[1, 'Test Jacket', 2, 2450]] }] },
];

for (const fixture of fixtures) {
  const csv = serializeCsvReport({
    brand: 'VYRO Fashion',
    title: `${fixture.type} Report`,
    reportType: fixture.type,
    generatedOn: '2026-12-10',
    period: '2026-12-04 to 2026-12-10',
    sections: fixture.sections,
  });
  assert.ok(csv.startsWith('\ufeff'), `${fixture.type} CSV includes UTF-8 BOM`);
  assert.ok(csv.includes('VYRO Fashion'), `${fixture.type} CSV includes branding`);
  assert.ok(csv.includes(`${fixture.type} Report`), `${fixture.type} CSV includes title`);
  assert.ok(csv.includes('Reporting period'), `${fixture.type} CSV includes period metadata`);
  assert.ok(csv.includes('2026-12-10'), `${fixture.type} CSV includes date values`);
  for (const header of fixture.sections.flatMap((section) => section.headers || [])) {
    assert.ok(csv.includes(header), `${fixture.type} CSV includes the ${header} column`);
  }
  assert.ok(csv.includes('MAD') || fixture.type === 'Orders', `${fixture.type} CSV currency labels are present where applicable`);
  assert.equal(reportFilename(fixture.type, '2026-12-10'), `VYRO-${fixture.type === 'Product Performance' ? 'Product-Performance' : fixture.type}-Report-2026-12-10.csv`);
}

const hostile = serializeCsvReport({
  brand: 'VYRO Fashion', title: 'Inventory Report', reportType: 'Inventory', generatedOn: '2026-12-10',
  sections: [{ headers: ['Product', 'Stock'], rows: [['=HYPERLINK("https://bad.example")'], ['+cmd'], ['-2'], ['@SUM(A1:A2)'], [' \t\u200b=SUM(A1)'], ['A, "quoted"\nname'], ['T-shirt été, édition'], [-2]] }],
});
assert.ok(hostile.includes("'=HYPERLINK("), 'formula-like text is neutralized');
assert.ok(hostile.includes("'+cmd") && hostile.includes("'-2") && hostile.includes("'@SUM"), 'all formula prefixes are neutralized');
assert.ok(hostile.includes("' \t\u200b=SUM(A1)"), 'leading whitespace and zero-width characters do not bypass formula protection');
assert.ok(hostile.includes('"A, ""quoted""\nname"'), 'commas, quotes, and line breaks are escaped');
assert.ok(hostile.includes('T-shirt été, édition'), 'UTF-8 accented text is preserved');
assert.ok(hostile.includes('"-2"') && !hostile.includes("'\"-2\""), 'negative numeric values remain numeric');
assert.ok(hostile.endsWith('\r\n'), 'rows use Excel-friendly CRLF line endings');

console.log(`PASS: ${fixtures.length} report fixtures, Excel CSV formatting, escaping, formula protection, and filenames.`);
