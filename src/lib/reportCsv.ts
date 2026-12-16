export type CsvValue = string | number | boolean | null | undefined;

export type CsvSection = {
  title?: string;
  headers?: string[];
  rows: CsvValue[][];
};

export type CsvReport = {
  brand: string;
  title: string;
  reportType: string;
  generatedOn: string;
  period?: string;
  sections: CsvSection[];
};

function escapeCsvValue(value: CsvValue): string {
  if (value === null || value === undefined) return '""';

  // Keep numeric cells numeric while protecting untrusted text from formulas.
  let text = typeof value === 'number' ? (Number.isFinite(value) ? String(value) : '') : String(value);
  let formulaCandidate = text.trimStart();
  while (formulaCandidate.startsWith('\u200b') || formulaCandidate.startsWith('\ufeff')) {
    formulaCandidate = formulaCandidate.slice(1).trimStart();
  }
  if (typeof value !== 'number' && /^[=+\-@]/.test(formulaCandidate)) {
    text = `'${text}`;
  }

  return `"${text.replaceAll('"', '""')}"`;
}

export function serializeCsvReport(report: CsvReport): string {
  const rows: CsvValue[][] = [
    [report.brand],
    [report.title],
    ['Report type', report.reportType],
    ['Generated on', report.generatedOn],
  ];

  if (report.period) rows.push(['Reporting period', report.period]);
  rows.push([]);

  for (const section of report.sections) {
    if (section.title) rows.push([section.title]);
    if (section.headers) rows.push(section.headers);
    rows.push(...section.rows);
    rows.push([]);
  }

  return `\ufeff${rows.map((row) => row.map(escapeCsvValue).join(',')).join('\r\n')}`;
}

export function reportFilename(reportType: string, date: string): string {
  const slug = reportType === 'Product Performance' ? 'Product-Performance' : reportType;
  return `VYRO-${slug}-Report-${date}.csv`;
}

export function downloadCsv(content: string, filename: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  try {
    anchor.click();
  } finally {
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
