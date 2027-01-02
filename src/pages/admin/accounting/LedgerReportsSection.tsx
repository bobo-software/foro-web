import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import AppLabledInput from '@/components/forms/AppLabledInput';
import LedgerService from '@/services/ledgerService';
import type {
  AccountTransactionLine,
  AccountTransactionsReport,
  BalanceSheetReport,
  CashFlowMethod,
  CashFlowStatement,
  ProfitLossReport,
  TrialBalance,
  TrialBalanceRow,
} from '@/types/ledger';
import { formatCurrency, SUPPORTED_CURRENCIES } from '@/utils/currency';
import { localDateISO } from '@/utils/localDateISO';
import { buildCsvLines, downloadCsvFile } from '@/utils/csvDownload';

type ReportTab = 'trial' | 'pl' | 'bs' | 'cf';

const REPORT_TABS: { id: ReportTab; label: string }[] = [
  { id: 'trial', label: 'Trial balance' },
  { id: 'pl', label: 'Profit & loss' },
  { id: 'bs', label: 'Balance sheet' },
  { id: 'cf', label: 'Cash flow' },
];

function sourceDocumentLink(
  line: Pick<AccountTransactionLine, 'sourceType' | 'sourceId' | 'sourceSubkey'>,
): { label: string; to: string } | null {
  const { sourceType, sourceId, sourceSubkey } = line;
  switch (sourceType) {
    case 'invoice':
      return sourceId != null ? { label: `Invoice #${sourceId}`, to: `/app/invoices/${sourceId}` } : null;
    case 'credit_note':
      return sourceId != null ? { label: `Credit note #${sourceId}`, to: `/app/invoices/${sourceId}` } : null;
    case 'payment':
      return sourceId != null
        ? { label: `Payment #${sourceId}`, to: `/app/finance/payments/${sourceId}/edit` }
        : { label: 'Payments', to: '/app/finance/payments' };
    case 'bill':
      return { label: sourceId != null ? `Bill #${sourceId}` : 'Bills', to: '/app/finance/expenses' };
    case 'bill_payment':
      return {
        label: sourceId != null ? `Bill payment #${sourceId}` : 'Bill payments',
        to: '/app/finance/expenses',
      };
    case 'expense':
      return sourceId != null
        ? { label: `Expense #${sourceId}`, to: `/app/finance/expenses/${sourceId}/edit` }
        : null;
    case 'payroll':
      return sourceId != null ? { label: `Pay run #${sourceId}`, to: `/app/payroll/runs/${sourceId}` } : null;
    case 'fixed_asset':
      return {
        label: sourceId != null ? `Fixed asset #${sourceId}` : 'Fixed assets',
        to: '/app/accounting?tab=fixed-assets',
      };
    case 'depreciation':
      return {
        label: sourceSubkey ? `Depreciation ${sourceSubkey}` : 'Fixed assets',
        to: '/app/accounting?tab=fixed-assets',
      };
    case 'bank_statement':
      return { label: 'Bank statement', to: '/app/accounting?tab=bank' };
    case 'manual':
      return { label: 'Manual journal', to: '/app/accounting?tab=journal' };
    case 'opening_balance':
      return { label: 'Opening balance', to: '/app/accounting?tab=opening' };
    default:
      return null;
  }
}

function currentMonthBounds(): { start: string; end: string } {
  const d = new Date();
  const y = d.getFullYear();
  const m = d.getMonth();
  const mm = String(m + 1).padStart(2, '0');
  const last = new Date(y, m + 1, 0).getDate();
  return { start: `${y}-${mm}-01`, end: `${y}-${mm}-${String(last).padStart(2, '0')}` };
}

export function LedgerReportsSection({ businessId }: { businessId: number }) {
  const [tab, setTab] = useState<ReportTab>('trial');
  const [asOf, setAsOf] = useState(localDateISO());
  const month = currentMonthBounds();
  const [periodStart, setPeriodStart] = useState(month.start);
  const [periodEnd, setPeriodEnd] = useState(month.end);
  const [trial, setTrial] = useState<TrialBalance | null>(null);
  const [pl, setPl] = useState<ProfitLossReport | null>(null);
  const [bs, setBs] = useState<BalanceSheetReport | null>(null);
  const [cf, setCf] = useState<CashFlowStatement | null>(null);
  const [method, setMethod] = useState<CashFlowMethod>('direct');
  const [displayCurrency, setDisplayCurrency] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drilldown, setDrilldown] = useState<AccountTransactionsReport | null>(null);
  const [drilldownLoading, setDrilldownLoading] = useState(false);

  const openDrilldown = useCallback(
    async (accountId: number, from: string, to: string) => {
      setDrilldownLoading(true);
      try {
        setDrilldown(
          await LedgerService.getAccountTransactions(businessId, accountId, from, to),
        );
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Failed to load account transactions');
      } finally {
        setDrilldownLoading(false);
      }
    },
    [businessId],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (tab === 'trial') {
        setTrial(await LedgerService.getTrialBalance(businessId, asOf, displayCurrency || undefined));
      } else if (tab === 'pl') {
        setPl(
          await LedgerService.getProfitLoss(
            businessId,
            periodStart,
            periodEnd,
            displayCurrency || undefined,
          ),
        );
      }
      else if (tab === 'cf') {
        setCf(await LedgerService.getCashFlow(businessId, periodStart, periodEnd, method));
      } else setBs(await LedgerService.getBalanceSheet(businessId, asOf));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load report';
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [businessId, tab, asOf, periodStart, periodEnd, method, displayCurrency]);

  useEffect(() => {
    void load();
  }, [load]);

  const exportCsv = () => {
    if (tab === 'trial' && trial) {
      const view = trial.display ?? null;
      const rowsToExport = view ? view.rows : trial.rows;
      const currency = view?.currency ?? trial.baseCurrency ?? 'ZAR';
      const csv = buildCsvLines(
        ['Code', 'Account', 'Type', 'Debit', 'Credit', 'Balance', 'Currency'],
        rowsToExport
          .filter((row) => row.debit !== 0 || row.credit !== 0)
          .map((row) => [
            row.code,
            row.name,
            row.type,
            row.debit.toFixed(2),
            row.credit.toFixed(2),
            row.balance.toFixed(2),
            currency,
          ]),
      );
      downloadCsvFile(`foro-trial-balance-${trial.asOf}-${currency}.csv`, csv);
      return;
    }
    if (tab === 'pl' && pl) {
      const incomeRows = pl.display ? pl.display.income : pl.income;
      const expenseRows = pl.display ? pl.display.expenses : pl.expenses;
      const totals = pl.display ? pl.display.totals : pl.totals;
      const currency = pl.display?.currency ?? pl.baseCurrency ?? 'ZAR';
      const csv = buildCsvLines(
        ['Section', 'Code', 'Account', 'Amount', 'Currency'],
        [
          ...incomeRows.map((row) => ['Income', row.code, row.name, row.amount.toFixed(2), currency]),
          ['Income total', '', '', totals.income.toFixed(2), currency],
          ...expenseRows.map((row) => ['Expense', row.code, row.name, row.amount.toFixed(2), currency]),
          ['Expense total', '', '', totals.expenses.toFixed(2), currency],
          ['Net profit', '', '', totals.netProfit.toFixed(2), currency],
        ],
      );
      downloadCsvFile(
        `foro-profit-loss-${pl.periodStart}-to-${pl.periodEnd}-${currency}.csv`,
        csv,
      );
      return;
    }
    if (tab === 'bs' && bs) {
      const csv = buildCsvLines(
        ['Section', 'Code', 'Account', 'Amount'],
        [
          ...bs.assets.map((row) => ['Asset', row.code, row.name, row.balance.toFixed(2)]),
          ['Assets total', '', '', bs.totals.assets.toFixed(2)],
          ...bs.liabilities.map((row) => [
            'Liability',
            row.code,
            row.name,
            (-row.balance).toFixed(2),
          ]),
          ...bs.equity.map((row) => ['Equity', row.code, row.name, (-row.balance).toFixed(2)]),
          ['Earnings', '', 'Income less expenses', bs.totals.earnings.toFixed(2)],
          ['Liabilities & equity total', '', '', bs.totals.liabilitiesAndEquity.toFixed(2)],
        ],
      );
      downloadCsvFile(`foro-balance-sheet-${bs.asOf}.csv`, csv);
      return;
    }
    if (tab === 'cf' && cf) {
      const sectionRows = [
        ['Operating', cf.sections.operating],
        ['Investing', cf.sections.investing],
        ['Financing', cf.sections.financing],
      ].flatMap(([label, section]) => {
        const typed = section as CashFlowStatement['sections']['operating'];
        return [
          ...typed.lines.map((line) => [
            String(label),
            line.code ?? '',
            line.name,
            line.amount.toFixed(2),
          ]),
          [`${String(label)} total`, '', '', typed.total.toFixed(2)],
        ];
      });
      const csv = buildCsvLines(
        ['Section', 'Code', 'Account', 'Amount'],
        [
          ['Opening cash', '', '', cf.openingCash.toFixed(2)],
          ...sectionRows,
          ['Net cash flow', '', '', cf.netCashFlow.toFixed(2)],
          ['Closing cash', '', '', cf.closingCash.toFixed(2)],
          ['Difference', '', '', cf.difference.toFixed(2)],
        ],
      );
      downloadCsvFile(
        `foro-cash-flow-${cf.periodStart}-to-${cf.periodEnd}-${cf.method}.csv`,
        csv,
      );
    }
  };

  const renderTrialRows = (rows: TrialBalanceRow[], currency: string) => (
    <table className="min-w-full text-sm">
      <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-400 dark:bg-slate-800">
        <tr>
          <th className="px-4 py-2">Code</th>
          <th className="px-4 py-2">Account</th>
          <th className="px-4 py-2">Type</th>
          <th className="px-4 py-2 text-right">Debit</th>
          <th className="px-4 py-2 text-right">Credit</th>
          <th className="px-4 py-2 text-right">Balance</th>
        </tr>
      </thead>
      <tbody className="text-slate-600 dark:text-slate-300">
        {rows
          .filter((row) => row.isActive || row.debit !== 0 || row.credit !== 0)
          .map((row) => (
            <tr
              key={row.accountId}
              onClick={() => void openDrilldown(row.accountId, '1900-01-01', asOf)}
              title="View transactions"
              className="cursor-pointer border-t border-slate-100 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-700/40"
            >
              <td className="px-4 py-1.5 font-mono text-xs text-slate-500">{row.code}</td>
              <td className="px-4 py-1.5">{row.name}</td>
              <td className="px-4 py-1.5 capitalize">{row.type}</td>
              <td className="px-4 py-1.5 text-right tabular-nums">
                {row.debit ? formatCurrency(row.debit, currency) : '—'}
              </td>
              <td className="px-4 py-1.5 text-right tabular-nums">
                {row.credit ? formatCurrency(row.credit, currency) : '—'}
              </td>
              <td className="px-4 py-1.5 text-right font-medium tabular-nums">
                {formatCurrency(row.balance, currency)}
              </td>
            </tr>
          ))}
      </tbody>
    </table>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-800">
          {REPORT_TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                tab === item.id
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-3">
          {tab === 'pl' || tab === 'cf' ? (
            <>
              <AppLabledInput
                label="From"
                type="date"
                className="w-40"
                value={periodStart}
                onChange={(e) => setPeriodStart(e.target.value)}
              />
              <AppLabledInput
                label="To"
                type="date"
                className="w-40"
                value={periodEnd}
                onChange={(e) => setPeriodEnd(e.target.value)}
              />
            </>
          ) : (
            <AppLabledInput
              label="As at"
              type="date"
              className="w-44"
              value={asOf}
              onChange={(e) => setAsOf(e.target.value)}
            />
          )}
          {tab === 'cf' && (
            <div className="mb-0.5 inline-flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-800">
              {(['direct', 'indirect'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setMethod(option)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                    method === option
                      ? 'bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  {option === 'direct' ? 'Direct' : 'Indirect'}
                </button>
              ))}
            </div>
          )}
          {(tab === 'trial' || tab === 'pl') && (
            <label className="mb-0.5 text-xs font-medium text-slate-600 dark:text-slate-300">
              Reporting currency
              <select
                value={displayCurrency}
                onChange={(e) => setDisplayCurrency(e.target.value)}
                className="ml-2 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="">Base ({trial?.baseCurrency ?? pl?.baseCurrency ?? 'ZAR'})</option>
                {SUPPORTED_CURRENCIES.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button
            type="button"
            onClick={exportCsv}
            disabled={
              loading ||
              (tab === 'trial'
                ? !trial
                : tab === 'pl'
                  ? !pl
                  : tab === 'cf'
                    ? !cf
                    : !bs)
            }
            className="mb-0.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="mb-0.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {loading ? 'Running…' : 'Refresh'}
          </button>
        </div>
      </div>

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </p>
      )}

      {tab === 'trial' && trial && (() => {
        const trialCurrency = trial.display?.currency ?? trial.baseCurrency ?? 'ZAR';
        const trialRows = trial.display ? trial.display.rows : trial.rows;
        const trialTotals = trial.display ? trial.display.totals : trial.totals;
        return (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="text-slate-500">
              As at {trial.asOf} · Base {trial.baseCurrency ?? 'ZAR'}
              {trial.display
                ? ` · Converted to ${trial.display.currency} @ ${trial.display.exchangeRate}`
                : ''}
            </span>
            <span
              className={`rounded px-2 py-0.5 font-medium ${
                trial.balanced
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                  : 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300'
              }`}
            >
              {trial.balanced ? 'Balanced' : 'Out of balance'}
            </span>
            <span className="ml-auto text-slate-500">
              Debits {formatCurrency(trialTotals.debit, trialCurrency)} · Credits{' '}
              {formatCurrency(trialTotals.credit, trialCurrency)}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Sign convention: positive balances are debit balances; negative balances are credit
            balances (liabilities, equity and income normally show as negative). Ledger postings are
            kept in {trial.baseCurrency ?? 'ZAR'}; document currencies are preserved on invoices, bills
            and payments.
          </p>
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
            <div className="overflow-x-auto">{renderTrialRows(trialRows, trialCurrency)}</div>
          </div>
        </div>
        );
      })()}

      {tab === 'pl' && pl && (() => {
        const plCurrency = pl.display?.currency ?? pl.baseCurrency ?? 'ZAR';
        const incomeRows = pl.display ? pl.display.income : pl.income;
        const expenseRows = pl.display ? pl.display.expenses : pl.expenses;
        const plTotals = pl.display ? pl.display.totals : pl.totals;
        return (
        <div className="space-y-3">
          <div className="text-xs text-slate-500">
            {pl.periodStart} → {pl.periodEnd} · Base {pl.baseCurrency ?? 'ZAR'}
            {pl.display
              ? ` · Converted to ${pl.display.currency} @ ${pl.display.exchangeRate}`
              : ''}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
              <div className="border-b border-slate-200 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-700">
                Income
              </div>
              <table className="min-w-full text-sm">
                <tbody className="text-slate-600 dark:text-slate-300">
                  {incomeRows.map((row) => (
                    <tr
                      key={row.accountId}
                      onClick={() => void openDrilldown(row.accountId, periodStart, periodEnd)}
                      title="View transactions"
                      className="cursor-pointer border-t border-slate-100 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-700/40"
                    >
                      <td className="px-4 py-1.5">
                        <span className="mr-2 font-mono text-xs text-slate-400">{row.code}</span>
                        {row.name}
                      </td>
                      <td className="px-4 py-1.5 text-right tabular-nums">
                        {formatCurrency(row.amount, plCurrency)}
                      </td>
                    </tr>
                  ))}
                  {incomeRows.length === 0 && (
                    <tr>
                      <td className="px-4 py-4 text-center text-xs text-slate-400" colSpan={2}>
                        No income posted in this period.
                      </td>
                    </tr>
                  )}
                  <tr className="border-t border-slate-200 font-semibold dark:border-slate-700">
                    <td className="px-4 py-2">Total income</td>
                    <td className="px-4 py-2 text-right tabular-nums">
                      {formatCurrency(plTotals.income, plCurrency)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
              <div className="border-b border-slate-200 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-700">
                Expenses
              </div>
              <table className="min-w-full text-sm">
                <tbody className="text-slate-600 dark:text-slate-300">
                  {expenseRows.map((row) => (
                    <tr
                      key={row.accountId}
                      onClick={() => void openDrilldown(row.accountId, periodStart, periodEnd)}
                      title="View transactions"
                      className="cursor-pointer border-t border-slate-100 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-700/40"
                    >
                      <td className="px-4 py-1.5">
                        <span className="mr-2 font-mono text-xs text-slate-400">{row.code}</span>
                        {row.name}
                      </td>
                      <td className="px-4 py-1.5 text-right tabular-nums">
                        {formatCurrency(row.amount, plCurrency)}
                      </td>
                    </tr>
                  ))}
                  {expenseRows.length === 0 && (
                    <tr>
                      <td className="px-4 py-4 text-center text-xs text-slate-400" colSpan={2}>
                        No expenses posted in this period.
                      </td>
                    </tr>
                  )}
                  <tr className="border-t border-slate-200 font-semibold dark:border-slate-700">
                    <td className="px-4 py-2">Total expenses</td>
                    <td className="px-4 py-2 text-right tabular-nums">
                      {formatCurrency(plTotals.expenses, plCurrency)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          <div className="rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm font-semibold text-indigo-900 dark:border-indigo-800 dark:bg-indigo-950/30 dark:text-indigo-200">
            Net profit: {formatCurrency(plTotals.netProfit, plCurrency)}
          </div>
        </div>
        );
      })()}

      {tab === 'bs' && bs && (
        <div className="space-y-3">
          <div className="flex items-center gap-3 text-xs">
            <span className="text-slate-500">As at {bs.asOf}</span>
            <span
              className={`rounded px-2 py-0.5 font-medium ${
                bs.balanced
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                  : 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300'
              }`}
            >
              {bs.balanced ? 'Balanced' : 'Out of balance'}
            </span>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {[
              { title: 'Assets', rows: bs.assets, total: bs.totals.assets, sign: 1 },
              { title: 'Liabilities', rows: bs.liabilities, total: bs.totals.liabilities, sign: -1 },
              { title: 'Equity', rows: bs.equity, total: bs.totals.equity, sign: -1 },
            ].map((section) => (
              <div
                key={section.title}
                className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800"
              >
                <div className="border-b border-slate-200 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-700">
                  {section.title}
                </div>
                <table className="min-w-full text-sm">
                  <tbody className="text-slate-600 dark:text-slate-300">
                    {section.rows.map((row) => (
                      <tr
                        key={row.accountId}
                        onClick={() => void openDrilldown(row.accountId, '1900-01-01', asOf)}
                        title="View transactions"
                        className="cursor-pointer border-t border-slate-100 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-700/40"
                      >
                        <td className="px-4 py-1.5">
                          <span className="mr-2 font-mono text-xs text-slate-400">{row.code}</span>
                          {row.name}
                        </td>
                        <td className="px-4 py-1.5 text-right tabular-nums">
                          {formatCurrency(row.balance * section.sign)}
                        </td>
                      </tr>
                    ))}
                    <tr className="border-t border-slate-200 font-semibold dark:border-slate-700">
                      <td className="px-4 py-2">Total {section.title.toLowerCase()}</td>
                      <td className="px-4 py-2 text-right tabular-nums">
                        {formatCurrency(section.total)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            ))}
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
              <div className="border-b border-slate-200 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-700">
                Earnings
              </div>
              <div className="space-y-2 p-4 text-sm">
                <div className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>Income less expenses (to date)</span>
                  <span className="tabular-nums">{formatCurrency(bs.totals.earnings)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2 font-semibold dark:border-slate-700">
                  <span>Total liabilities &amp; equity</span>
                  <span className="tabular-nums">
                    {formatCurrency(bs.totals.liabilitiesAndEquity)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'cf' && cf && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="text-slate-500">
              {cf.periodStart} → {cf.periodEnd}
            </span>
            <span
              className={`rounded px-2 py-0.5 font-medium ${
                cf.reconciled
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                  : 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300'
              }`}
            >
              {cf.reconciled ? 'Reconciled' : 'Difference to bank movement'}
            </span>
            <span className="ml-auto text-slate-500 capitalize">{cf.method} method</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { label: 'Opening cash', amount: cf.openingCash },
              { label: 'Net cash flow', amount: cf.netCashFlow },
              { label: 'Closing cash', amount: cf.closingCash },
            ].map((card) => (
              <div
                key={card.label}
                className="rounded-lg border border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-800"
              >
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                  {card.label}
                </p>
                <p className="mt-1 text-lg font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                  {formatCurrency(card.amount)}
                </p>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Positive amounts are cash inflows and negative amounts are cash outflows. Opening cash
            plus net cash flow equals closing cash
            {cf.reconciled
              ? ' and matches the bank ledger balance.'
              : ` — difference ${formatCurrency(cf.difference)}.`}
            {cf.method === 'indirect'
              ? ' Indirect operating cash starts from net profit plus working-capital movements and any other operating adjustments.'
              : ''}
          </p>
          {(
            [
              ['operating', 'Operating activities'],
              ['investing', 'Investing activities'],
              ['financing', 'Financing activities'],
            ] as const
          ).map(([key, title]) => {
            const section = cf.sections[key];
            return (
              <div
                key={key}
                className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800"
              >
                <div className="border-b border-slate-200 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-700">
                  {title}
                </div>
                <table className="min-w-full text-sm">
                  <tbody className="text-slate-600 dark:text-slate-300">
                    {section.lines.map((line, index) => (
                      <tr
                        key={`${line.accountId ?? 'adj'}-${line.name}-${index}`}
                        onClick={
                          line.accountId != null
                            ? () =>
                                void openDrilldown(
                                  line.accountId!,
                                  cf.periodStart,
                                  cf.periodEnd,
                                )
                            : undefined
                        }
                        title={line.accountId != null ? 'View transactions' : undefined}
                        className={`border-t border-slate-100 dark:border-slate-700 ${
                          line.accountId != null
                            ? 'cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700/40'
                            : ''
                        }`}
                      >
                        <td className="px-4 py-1.5">
                          {line.code && (
                            <span className="mr-2 font-mono text-xs text-slate-400">
                              {line.code}
                            </span>
                          )}
                          {line.name}
                        </td>
                        <td className="px-4 py-1.5 text-right tabular-nums">
                          {formatCurrency(line.amount)}
                        </td>
                      </tr>
                    ))}
                    {section.lines.length === 0 && (
                      <tr>
                        <td className="px-4 py-4 text-center text-xs text-slate-400" colSpan={2}>
                          No cash movements in this section.
                        </td>
                      </tr>
                    )}
                    <tr className="border-t border-slate-200 font-semibold dark:border-slate-700">
                      <td className="px-4 py-2">Net {title.toLowerCase()}</td>
                      <td className="px-4 py-2 text-right tabular-nums">
                        {formatCurrency(section.total)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            );
          })}
          {cf.cashAccounts.length > 0 && (
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-300">
              <p className="mb-1 font-semibold text-slate-700 dark:text-slate-200">Cash accounts</p>
              <div className="space-y-1">
                {cf.cashAccounts.map((account) => (
                  <div key={account.accountId} className="flex flex-wrap justify-between gap-2">
                    <span>
                      <span className="mr-2 font-mono text-slate-400">{account.code}</span>
                      {account.name}
                    </span>
                    <span className="tabular-nums">
                      {formatCurrency(account.openingBalance)} →{' '}
                      {formatCurrency(account.closingBalance)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {drilldownLoading && (
        <p className="text-xs text-slate-500 dark:text-slate-400">Loading account transactions…</p>
      )}

      {drilldown && !drilldownLoading && (
        <div className="space-y-3 rounded-lg border border-indigo-200 bg-white p-4 dark:border-indigo-900/60 dark:bg-slate-800">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                <span className="mr-2 font-mono text-xs text-slate-400">
                  {drilldown.account.code}
                </span>
                {drilldown.account.name} — transactions
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {drilldown.periodStart} → {drilldown.periodEnd} · click any row in the reports above
                to inspect its postings and source documents.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDrilldown(null)}
              className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-600 dark:border-slate-600 dark:text-slate-300"
            >
              Close
            </button>
          </div>
          <div className="grid gap-2 sm:grid-cols-4">
            {[
              { label: 'Opening balance', amount: drilldown.openingBalance },
              { label: 'Total debits', amount: drilldown.totalDebit },
              { label: 'Total credits', amount: drilldown.totalCredit },
              { label: 'Closing balance', amount: drilldown.closingBalance },
            ].map((card) => (
              <div
                key={card.label}
                className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 dark:border-slate-700 dark:bg-slate-900/40"
              >
                <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
                  {card.label}
                </p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                  {formatCurrency(card.amount)}
                </p>
              </div>
            ))}
          </div>
          <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="overflow-x-auto">
              <table className="min-w-full text-xs">
                <thead className="bg-slate-50 text-left uppercase tracking-wide text-slate-400 dark:bg-slate-900">
                  <tr>
                    <th className="px-3 py-1.5">Date</th>
                    <th className="px-3 py-1.5">Source</th>
                    <th className="px-3 py-1.5">Memo / reference</th>
                    <th className="px-3 py-1.5 text-right">Debit</th>
                    <th className="px-3 py-1.5 text-right">Credit</th>
                    <th className="px-3 py-1.5 text-right">Balance</th>
                    <th className="px-3 py-1.5">Document</th>
                  </tr>
                </thead>
                <tbody className="text-slate-600 dark:text-slate-300">
                  {drilldown.transactions.map((line) => {
                    const link = sourceDocumentLink(line);
                    return (
                      <tr
                        key={line.lineId}
                        className="border-t border-slate-100 dark:border-slate-700"
                      >
                        <td className="whitespace-nowrap px-3 py-1.5">{line.entryDate}</td>
                        <td className="px-3 py-1.5">
                          {line.sourceType.replace(/_/g, ' ')}
                          {line.sourceId != null ? ` #${line.sourceId}` : ''}
                          {line.sourceType === 'depreciation' && line.sourceSubkey
                            ? ` · ${line.sourceSubkey}`
                            : ''}
                        </td>
                        <td className="px-3 py-1.5">
                          {line.memo}
                          {line.reference ? ` · ${line.reference}` : ''}
                          {line.lineMemo ? (
                            <div className="text-[10px] text-slate-400">{line.lineMemo}</div>
                          ) : null}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums">
                          {line.debit ? formatCurrency(line.debit) : '—'}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums">
                          {line.credit ? formatCurrency(line.credit) : '—'}
                        </td>
                        <td className="px-3 py-1.5 text-right font-medium tabular-nums">
                          {formatCurrency(line.runningBalance)}
                        </td>
                        <td className="px-3 py-1.5">
                          {link ? (
                            <Link
                              to={link.to}
                              className="font-medium text-indigo-600 no-underline hover:underline dark:text-indigo-400"
                            >
                              {link.label}
                            </Link>
                          ) : (
                            <span className="text-slate-300 dark:text-slate-600">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {drilldown.transactions.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-3 py-6 text-center text-slate-400">
                        No transactions for this account in the period.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default LedgerReportsSection;
