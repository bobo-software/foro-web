import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuArrowLeft, LuDownload, LuEllipsisVertical, LuTrash2 } from 'react-icons/lu';
import AppPageHeader from '@/components/elements/AppPageHeader';
import { BudgetTotalsCard } from '@/components/elements/BudgetTotalsCard';
import { BudgetMonthlySpendBars } from '@/components/elements/BudgetMonthlySpendBars';
import { BudgetBalancesCard } from '@/components/elements/BudgetBalancesCard';
import { useBudgetStore } from '@/stores/data/BudgetStore';
import { formatCurrency } from '@/utils/currency';
import { exportBudgetVarianceCsv } from '@/utils/budgetCsv';
import {
  BUDGET_STATUS_LABELS,
  budgetPeriodType,
  currentMonthIso,
  monthLabel,
  statusBadgeClass,
  varianceTone,
} from '@/utils/budget';
import { BudgetMonthlyView } from './BudgetMonthlyView';
import type { BudgetVarianceLine } from '@/types/budget';

export function BudgetDetailPage() {
  const { id } = useParams<{ id: string }>();
  const budgetId = Number(id);
  const navigate = useNavigate();
  const currentBudget = useBudgetStore((s) => s.currentBudget);
  const currentLines = useBudgetStore((s) => s.currentLines);
  const variance = useBudgetStore((s) => s.variance);
  const loading = useBudgetStore((s) => s.loading);
  const loadingVariance = useBudgetStore((s) => s.loadingVariance);
  const saving = useBudgetStore((s) => s.saving);
  const error = useBudgetStore((s) => s.error);
  const fetchFull = useBudgetStore((s) => s.fetchFull);
  const fetchVariance = useBudgetStore((s) => s.fetchVariance);
  const deleteBudget = useBudgetStore((s) => s.deleteBudget);
  const createCategory = useBudgetStore((s) => s.createCategory);
  const saveLines = useBudgetStore((s) => s.saveLines);

  const [view, setView] = useState<'monthly' | 'yearly'>('yearly');
  const [mode, setMode] = useState<'ytd' | 'annual'>('ytd');
  const [basis, setBasis] = useState<'documents' | 'ledger'>('documents');
  const [selectedMonth, setSelectedMonth] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);

  const budgetType = currentBudget
    ? budgetPeriodType(currentBudget.periodStart, currentBudget.periodEnd)
    : 'yearly';
  const isMonthlyBudget = budgetType === 'monthly';

  const todayMonth = currentMonthIso();
  const budgetStartMonth = currentBudget?.periodStart.slice(0, 7) ?? '';
  const budgetInFuture = budgetStartMonth !== '' && todayMonth < budgetStartMonth;
  // A monthly budget always opens in its month view; a future yearly budget
  // defaults to Full year because YTD has no months yet.
  const effectiveView = isMonthlyBudget ? 'monthly' : view;
  const effectiveMode = budgetInFuture ? 'annual' : mode;

  useEffect(() => {
    if (!Number.isFinite(budgetId)) return;
    void fetchFull(budgetId).catch(() => undefined);
  }, [budgetId, fetchFull]);

  useEffect(() => {
    if (!Number.isFinite(budgetId)) return;
    // The monthly view needs every month; the yearly view honours the YTD/full-year toggle.
    void fetchVariance(budgetId, {
      mode: effectiveView === 'monthly' ? 'annual' : effectiveMode,
      basis,
    });
  }, [budgetId, effectiveView, effectiveMode, basis, fetchVariance]);

  useEffect(() => {
    if (!variance) return;
    if (variance.months.includes(selectedMonth)) return;
    const today = currentMonthIso();
    setSelectedMonth(variance.months.includes(today) ? today : variance.months[0] ?? '');
  }, [variance, selectedMonth]);

  const currency = currentBudget?.currency ?? 'ZAR';

  const sortedLines = useMemo(() => {
    if (!variance) return [];
    return variance.lines
      .filter((line) => line.hasBudget || line.actual !== 0)
      .sort((a, b) => {
        if (a.kind !== b.kind) return a.kind === 'income' ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
  }, [variance]);

  async function handleDelete() {
    if (!currentBudget) return;
    if (!window.confirm(`Delete “${currentBudget.name}”? This removes its monthly amounts.`)) return;
    try {
      await deleteBudget(currentBudget.id);
      toast.success('Budget deleted');
      navigate('/app/budgeting');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not delete the budget');
    }
  }

  const activeMonth = selectedMonth || variance?.months[0] || '';

  function currentLineSpecs() {
    return currentLines.map((line) => ({
      categoryId: line.categoryId,
      periodMonth: line.periodMonth,
      amount: Number(line.amount),
    }));
  }

  async function refreshAfterItemChange() {
    await fetchFull(budgetId);
    await fetchVariance(budgetId, {
      mode: effectiveView === 'monthly' ? 'annual' : effectiveMode,
      basis,
    });
  }

  async function handleUpdateAmount(line: BudgetVarianceLine, value: string) {
    if (!activeMonth) return;
    const trimmed = value.trim();
    const amount = trimmed === '' ? null : Number(trimmed);
    if (amount != null && (!Number.isFinite(amount) || amount < 0)) {
      toast.error('Enter a valid amount');
      throw new Error('Invalid amount');
    }

    try {
      const lines = currentLineSpecs().filter(
        (item) => !(item.categoryId === line.categoryId && item.periodMonth === activeMonth),
      );
      if (amount != null) {
        lines.push({ categoryId: line.categoryId, periodMonth: activeMonth, amount });
      }
      await saveLines(budgetId, lines);
      await refreshAfterItemChange();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update the amount');
      throw err;
    }
  }

  async function handleAddItem(input: {
    name: string;
    section: 'income' | 'expense';
    amount: string;
  }) {
    if (!activeMonth) {
      toast.error('Choose a month first');
      return;
    }
    if (!input.name.trim()) {
      toast.error('Give the item a name');
      throw new Error('Missing name');
    }
    const trimmed = input.amount.trim();
    const amount = trimmed === '' ? 0 : Number(trimmed);
    if (!Number.isFinite(amount) || amount < 0) {
      toast.error('Enter a valid amount');
      throw new Error('Invalid amount');
    }

    try {
      const category = await createCategory({
        name: input.name.trim(),
        kind: input.section === 'income' ? 'income' : 'expense',
        section: input.section,
        source: 'manual',
        sourceKey: '',
        sortOrder: 500,
      });
      await saveLines(budgetId, [
        ...currentLineSpecs(),
        { categoryId: category.id, periodMonth: activeMonth, amount },
      ]);
      await refreshAfterItemChange();
      toast.success('Budget item added');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not add the item');
      throw err;
    }
  }

  if (!Number.isFinite(budgetId)) {
    return <div className="text-sm text-red-600 dark:text-red-400">Invalid budget id.</div>;
  }

  if (loading && !currentBudget) {
    return <div className="text-sm text-slate-500 dark:text-slate-400">Loading budget…</div>;
  }

  if (!currentBudget) {
    return (
      <div className="space-y-3 text-sm text-slate-600 dark:text-slate-400">
        <p>Budget not found or you do not have access.</p>
        {error ? <p className="text-red-600 dark:text-red-400">{error}</p> : null}
        <Link to="/app/budgeting" className="text-indigo-600 no-underline dark:text-indigo-400">
          Back to budgets
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <AppPageHeader
        title={currentBudget.name}
        subtitle={`${currentBudget.periodStart} – ${currentBudget.periodEnd} · ${currentBudget.currency} · ${isMonthlyBudget ? 'Monthly budget' : 'Yearly budget'}`}
        showBackButton
        onBackClick={() => navigate('/app/budgeting')}
        actions={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <span
              className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${statusBadgeClass(currentBudget.status)}`}
            >
              {BUDGET_STATUS_LABELS[currentBudget.status]}
            </span>
            <button
              type="button"
              onClick={() => {
                if (variance) exportBudgetVarianceCsv(currentBudget.name, variance, currency);
              }}
              disabled={!variance}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <LuDownload className="h-3.5 w-3.5" /> Export CSV
            </button>
            <Link
              to={`/app/budgeting/budgets/${currentBudget.id}/edit`}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 no-underline hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Edit
            </Link>
            <div className="relative">
              <button
                type="button"
                aria-label="More actions"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((open) => !open)}
                className="inline-flex h-[30px] items-center rounded-lg border border-slate-300 px-2 text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                <LuEllipsisVertical className="h-4 w-4" />
              </button>
              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 z-20 mt-1 w-44 rounded-lg border border-slate-200 bg-white p-1 shadow-lg dark:border-slate-700 dark:bg-slate-800"
                >
                  <button
                    type="button"
                    role="menuitem"
                    disabled={saving}
                    onClick={() => {
                      setMenuOpen(false);
                      void handleDelete();
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 dark:text-red-300 dark:hover:bg-red-950/40"
                  >
                    <LuTrash2 className="h-3.5 w-3.5" /> Delete budget
                  </button>
                </div>
              )}
            </div>
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-2" data-testid="budget-view-options">
        {!isMonthlyBudget ? (
          <div className="inline-flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-600">
            {(['monthly', 'yearly'] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setView(option)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${
                  view === option
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {option === 'monthly' ? 'Monthly' : 'Yearly'}
              </button>
            ))}
          </div>
        ) : null}
        {effectiveView === 'yearly' && !isMonthlyBudget && !budgetInFuture ? (
          <div className="inline-flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-600">
            {(['ytd', 'annual'] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setMode(option)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${
                  effectiveMode === option
                    ? 'bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900'
                    : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {option === 'ytd' ? 'YTD' : 'Full year'}
              </button>
            ))}
          </div>
        ) : null}
        <div className="inline-flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-600">
          {(['documents', 'ledger'] as const).map((option) => (
            <button
              key={option}
              type="button"
              title={
                option === 'ledger'
                  ? 'Actuals from the double-entry ledger (net of VAT; includes posted payroll journals)'
                  : 'Default: actuals from issued documents and paid payroll'
              }
              onClick={() => setBasis(option)}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${
                basis === option
                  ? 'bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900'
                  : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              {option === 'ledger' ? 'Ledger actuals' : 'Document actuals (default)'}
            </button>
          ))}
        </div>
        {effectiveView === 'monthly' && variance ? (
          <label className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
            Month
            <select
              value={
                variance.months.includes(selectedMonth)
                  ? selectedMonth
                  : variance.months[0] ?? ''
              }
              onChange={(event) => setSelectedMonth(event.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-[11px] dark:border-slate-600 dark:bg-slate-900"
            >
              {variance.months.map((item) => (
                <option key={item} value={item}>
                  {monthLabel(item)}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>

      {variance ? (
        <p
          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-600 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-300"
          data-testid="budget-basis-helper"
        >
          {variance.basis === 'ledger' ? (
            <>
              <strong>Ledger actuals</strong> come from posted double-entry journal lines, so
              figures are <strong>net of VAT</strong>. Cost of sales from stock movements maps to
              its own <strong>Cost of sales</strong> category; paid payroll runs post to
              <strong> Salaries &amp; wages</strong> and map to the <strong>Payroll</strong> category
              from the ledger.
            </>
          ) : (
            <>
              <strong>Document actuals (default)</strong> come from issued invoices (net of credit
              notes), supplier bills, cash expenses and paid payroll. They use the same VAT basis
              as the tax module — ex VAT when VAT-registered, otherwise VAT-inclusive — except cash
              expenses, which are counted <strong>gross of VAT</strong> here. Switch to ledger
              actuals for VAT-exclusive journal postings and cost of sales.
            </>
          )}
        </p>
      ) : null}

      {loadingVariance && !variance ? (
        <div className="text-sm text-slate-500 dark:text-slate-400">Loading variance…</div>
      ) : variance ? (
        effectiveView === 'monthly' ? (
          <BudgetMonthlyView
            variance={variance}
            currency={currency}
            selectedMonth={selectedMonth}
            onUpdateAmount={handleUpdateAmount}
            onAddItem={handleAddItem}
          />
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <BudgetTotalsCard title="Income" totals={variance.income} currency={currency} />
              <BudgetTotalsCard title="Expenses" totals={variance.expense} currency={currency} />
              <BudgetTotalsCard title="Net" totals={variance.net} currency={currency} />
            </div>

            <div className="grid gap-3 lg:grid-cols-[1.6fr_1fr]">
              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-50 text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                      <th className="px-3 py-2 text-left font-medium">Category</th>
                      <th className="px-3 py-2 text-right font-medium">Budget</th>
                      <th className="px-3 py-2 text-right font-medium">Actual</th>
                      <th className="px-3 py-2 text-right font-medium">Variance</th>
                      <th className="px-3 py-2 text-right font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedLines.map((line) => (
                      <tr key={line.id} className="border-t border-slate-100 dark:border-slate-700/60">
                        <td className="px-3 py-1.5">
                          <div className="font-medium text-slate-800 dark:text-slate-100">{line.name}</div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">
                            {line.kind === 'income' ? 'Income' : 'Expense'}
                          </div>
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                          {formatCurrency(line.budget, currency)}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums text-slate-700 dark:text-slate-200">
                          {formatCurrency(line.actual, currency)}
                        </td>
                        <td className={`px-3 py-1.5 text-right tabular-nums ${varianceTone(line.favourable, line.variance)}`}>
                          {line.variance >= 0 ? '+' : ''}
                          {formatCurrency(line.variance, currency)}
                        </td>
                        <td className="px-3 py-1.5 text-right">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium ${
                              line.variance === 0
                                ? 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                                : line.favourable
                                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                  : 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300'
                            }`}
                          >
                            {line.variance === 0 ? 'On plan' : line.favourable ? 'Favourable' : 'Off plan'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
                <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  Monthly spend vs budget
                </h2>
                <p className="mb-3 text-[11px] text-slate-500 dark:text-slate-400">
                  Expense actuals against the monthly plan.
                </p>
                <BudgetMonthlySpendBars variance={variance} currency={currency} />
              </div>
            </div>
          </>
        )
      ) : (
        <div className="text-sm text-slate-500 dark:text-slate-400">Variance unavailable.</div>
      )}

      {effectiveView === 'yearly' ? (
        <BudgetBalancesCard currency={currency} />
      ) : null}

      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <LuArrowLeft className="h-3.5 w-3.5" />
        <Link to="/app/budgeting" className="no-underline hover:text-slate-700 dark:hover:text-slate-200">
          Back to all budgets
        </Link>
      </div>
    </div>
  );
}

export default BudgetDetailPage;
