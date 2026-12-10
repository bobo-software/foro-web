import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuArrowLeft, LuDownload, LuExternalLink, LuTrash2 } from 'react-icons/lu';
import AppPageHeader from '@/components/elements/AppPageHeader';
import { BudgetTotalsCard } from '@/components/elements/BudgetTotalsCard';
import { BudgetMonthlySpendBars } from '@/components/elements/BudgetMonthlySpendBars';
import { BudgetBalancesCard } from '@/components/elements/BudgetBalancesCard';
import {
  BudgetItemEditorModal,
  type BudgetItemSaveInput,
} from '@/components/modals/BudgetItemEditorModal';
import { useBudgetStore } from '@/stores/data/BudgetStore';
import { formatCurrency } from '@/utils/currency';
import { exportBudgetVarianceCsv } from '@/utils/budgetCsv';
import {
  BUDGET_STATUS_LABELS,
  budgetPeriodType,
  currentMonthIso,
  formatPercent,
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
  const currentBalances = useBudgetStore((s) => s.currentBalances);
  const currentLines = useBudgetStore((s) => s.currentLines);
  const variance = useBudgetStore((s) => s.variance);
  const projectRollup = useBudgetStore((s) => s.projectRollup);
  const loading = useBudgetStore((s) => s.loading);
  const loadingVariance = useBudgetStore((s) => s.loadingVariance);
  const saving = useBudgetStore((s) => s.saving);
  const error = useBudgetStore((s) => s.error);
  const fetchFull = useBudgetStore((s) => s.fetchFull);
  const fetchVariance = useBudgetStore((s) => s.fetchVariance);
  const fetchProjectRollup = useBudgetStore((s) => s.fetchProjectRollup);
  const deleteBudget = useBudgetStore((s) => s.deleteBudget);
  const createCategory = useBudgetStore((s) => s.createCategory);
  const saveLines = useBudgetStore((s) => s.saveLines);

  const [view, setView] = useState<'monthly' | 'yearly'>('yearly');
  const [mode, setMode] = useState<'ytd' | 'annual'>('ytd');
  const [selectedMonth, setSelectedMonth] = useState('');
  const [itemEditorOpen, setItemEditorOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<BudgetVarianceLine | null>(null);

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
    void fetchProjectRollup(budgetId);
  }, [budgetId, fetchFull, fetchProjectRollup]);

  useEffect(() => {
    if (!Number.isFinite(budgetId)) return;
    // The monthly view needs every month; the yearly view honours the YTD/full-year toggle.
    void fetchVariance(budgetId, {
      mode: effectiveView === 'monthly' ? 'annual' : effectiveMode,
    });
  }, [budgetId, effectiveView, effectiveMode, fetchVariance]);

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
      navigate('/app/budgeting/budgets');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not delete the budget');
    }
  }

  function openAddItem() {
    setEditingItem(null);
    setItemEditorOpen(true);
  }

  function openEditItem(line: BudgetVarianceLine) {
    setEditingItem(line);
    setItemEditorOpen(true);
  }

  function closeItemEditor() {
    setItemEditorOpen(false);
    setEditingItem(null);
  }

  const editorMonth = selectedMonth || variance?.months[0] || '';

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
    });
  }

  async function handleSaveItem(input: BudgetItemSaveInput) {
    if (!editorMonth) {
      toast.error('Choose a month first');
      return;
    }
    const amountText = input.amount.trim();
    const amount = amountText === '' ? null : Number(amountText);
    if (amount != null && (!Number.isFinite(amount) || amount < 0)) {
      toast.error('Enter a valid amount');
      return;
    }

    try {
      const lines = currentLineSpecs();
      if (editingItem) {
        const next = lines.filter(
          (line) => !(line.categoryId === editingItem.categoryId && line.periodMonth === editorMonth),
        );
        if (amount != null) {
          next.push({ categoryId: editingItem.categoryId, periodMonth: editorMonth, amount });
        }
        await saveLines(budgetId, next);
      } else {
        if (!input.name.trim()) {
          toast.error('Give the item a name');
          return;
        }
        const category = await createCategory({
          name: input.name.trim(),
          kind: input.section === 'income' ? 'income' : 'expense',
          section: input.section,
          source: 'manual',
          sourceKey: '',
          sortOrder: 500,
        });
        await saveLines(budgetId, [
          ...lines,
          { categoryId: category.id, periodMonth: editorMonth, amount: amount ?? 0 },
        ]);
      }
      await refreshAfterItemChange();
      toast.success(editingItem ? 'Budget item updated' : 'Budget item added');
      closeItemEditor();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save the budget item');
    }
  }

  async function handleRemoveItem() {
    if (!editingItem || !editorMonth) return;
    try {
      const next = currentLineSpecs().filter(
        (line) => !(line.categoryId === editingItem.categoryId && line.periodMonth === editorMonth),
      );
      await saveLines(budgetId, next);
      await refreshAfterItemChange();
      toast.success('Item removed from this month');
      closeItemEditor();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not remove the budget item');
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
        <Link to="/app/budgeting/budgets" className="text-indigo-600 no-underline dark:text-indigo-400">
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
        onBackClick={() => navigate('/app/budgeting/budgets')}
        actions={
          <div className="flex flex-wrap items-center justify-end gap-2">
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
            <button
              type="button"
              onClick={() => void handleDelete()}
              disabled={saving}
              className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/40"
            >
              <LuTrash2 className="h-3.5 w-3.5" /> Delete
            </button>
          </div>
        }
      />

      {loadingVariance && !variance ? (
        <div className="text-sm text-slate-500 dark:text-slate-400">Loading variance…</div>
      ) : variance ? (
        effectiveView === 'monthly' ? (
          <BudgetMonthlyView
            variance={variance}
            currency={currency}
            selectedMonth={selectedMonth}
            onMonthChange={setSelectedMonth}
            isMonthlyBudget={isMonthlyBudget}
            balances={currentBalances}
            onEditLine={openEditItem}
            onAddItem={openAddItem}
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
                      <th className="px-3 py-2 text-right font-medium">%</th>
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
                        <td className="px-3 py-1.5 text-right tabular-nums text-slate-500 dark:text-slate-400">
                          {formatPercent(line.variancePct, 1)}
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

      {view === 'yearly' ? (
        <BudgetBalancesCard balances={currentBalances} currency={currency} />
      ) : null}

      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
        <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Project budgets</h2>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Read-only roll-up of the budget amount/hours already set on project pages. Full project
          cost roll-up is a follow-up.
        </p>
        {projectRollup.length === 0 ? (
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">No projects for this business.</p>
        ) : (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-slate-500 dark:text-slate-400">
                  <th className="px-2 py-1.5 text-left font-medium">Project</th>
                  <th className="px-2 py-1.5 text-right font-medium">Budget amount</th>
                  <th className="px-2 py-1.5 text-right font-medium">Budget hours</th>
                  <th className="px-2 py-1.5 text-right font-medium">Billable hours</th>
                  <th className="px-2 py-1.5" />
                </tr>
              </thead>
              <tbody>
                {projectRollup.map((project) => (
                  <tr key={project.id} className="border-t border-slate-100 dark:border-slate-700/60">
                    <td className="px-2 py-1.5 text-slate-800 dark:text-slate-100">{project.name}</td>
                    <td className="px-2 py-1.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                      {project.budgetAmount == null ? '—' : formatCurrency(project.budgetAmount, currency)}
                    </td>
                    <td className="px-2 py-1.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                      {project.budgetHours == null ? '—' : project.budgetHours}
                    </td>
                    <td className="px-2 py-1.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                      {(project.billableMinutes / 60).toFixed(1)}
                    </td>
                    <td className="px-2 py-1.5 text-right">
                      <Link
                        to={`/app/companies/${project.companyId}/projects/${project.id}`}
                        className="inline-flex items-center gap-1 text-indigo-600 no-underline hover:text-indigo-500 dark:text-indigo-400"
                      >
                        Open <LuExternalLink className="h-3 w-3" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <LuArrowLeft className="h-3.5 w-3.5" />
        <Link to="/app/budgeting/budgets" className="no-underline hover:text-slate-700 dark:hover:text-slate-200">
          Back to all budgets
        </Link>
      </div>

      <BudgetItemEditorModal
        isOpen={itemEditorOpen}
        mode={editingItem ? 'edit' : 'new'}
        categoryName={editingItem?.name}
        section={editingItem?.section}
        month={editorMonth}
        initialAmount={
          editingItem ? String(editingItem.budgetByMonth[editorMonth] ?? '') : ''
        }
        saving={saving}
        onClose={closeItemEditor}
        onSave={handleSaveItem}
        onRemove={editingItem ? handleRemoveItem : undefined}
      />
    </div>
  );
}

export default BudgetDetailPage;
