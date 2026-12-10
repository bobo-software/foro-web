import { buildCsvLines, downloadCsvFile } from './csvDownload';
import type { BudgetVariance } from '@/types/budget';

function safeFilename(value: string): string {
  return value.replace(/[^a-z0-9-_]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'budget';
}

export function exportBudgetVarianceCsv(
  budgetName: string,
  variance: BudgetVariance,
  currency: string,
): void {
  const headers = [
    'Category',
    'Kind',
    'Budget',
    'Actual',
    'Variance',
    'Variance %',
    'Status',
  ];

  const rows: unknown[][] = variance.lines.map((line) => [
    line.name,
    line.kind === 'income' ? 'Income' : 'Expense',
    line.budget.toFixed(2),
    line.actual.toFixed(2),
    line.variance.toFixed(2),
    line.variancePct == null ? '' : (line.variancePct * 100).toFixed(2),
    line.variance === 0 ? 'On plan' : line.favourable ? 'Favourable' : 'Off plan',
  ]);

  rows.push(
    ['Income total', 'Income', variance.income.budget.toFixed(2), variance.income.actual.toFixed(2), variance.income.variance.toFixed(2), variance.income.variancePct == null ? '' : (variance.income.variancePct * 100).toFixed(2), variance.income.favourable ? 'Favourable' : 'Off plan'],
    ['Expense total', 'Expense', variance.expense.budget.toFixed(2), variance.expense.actual.toFixed(2), variance.expense.variance.toFixed(2), variance.expense.variancePct == null ? '' : (variance.expense.variancePct * 100).toFixed(2), variance.expense.favourable ? 'Favourable' : 'Off plan'],
    ['Net total', 'Net', variance.net.budget.toFixed(2), variance.net.actual.toFixed(2), variance.net.variance.toFixed(2), variance.net.variancePct == null ? '' : (variance.net.variancePct * 100).toFixed(2), variance.net.favourable ? 'Favourable' : 'Off plan'],
  );

  rows.push(['', '', '', '', '', '', '']);
  rows.push(['Month', 'Income budget', 'Income actual', 'Expense budget', 'Expense actual', 'Net budget', 'Net actual']);
  for (const month of variance.monthly) {
    rows.push([
      month.month,
      month.income.budget.toFixed(2),
      month.income.actual.toFixed(2),
      month.expense.budget.toFixed(2),
      month.expense.actual.toFixed(2),
      month.net.budget.toFixed(2),
      month.net.actual.toFixed(2),
    ]);
  }

  const csv = buildCsvLines(headers, rows);
  downloadCsvFile(
    `budget-${safeFilename(budgetName)}-${variance.mode}.csv`,
    `${csv}\r\n# Currency: ${currency}\r\n`,
  );
}
