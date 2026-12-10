import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuArrowLeft, LuCalculator, LuPlus } from 'react-icons/lu';
import AppPageHeader from '@/components/elements/AppPageHeader';
import { BudgetMonthGrid, type BudgetGridValues } from '@/components/elements/BudgetMonthGrid';
import { useBudgetStore } from '@/stores/data/BudgetStore';
import { useBusinessStore } from '@/stores/data/BusinessStore';
import type { BudgetStatus } from '@/types/budget';
import type { BudgetPeriodType } from '@/utils/budget';
import {
  BUDGET_STATUS_LABELS,
  budgetPeriodType,
  currentMonthIso,
  monthRange,
  monthsBetween,
} from '@/utils/budget';

interface FormState {
  name: string;
  budgetType: BudgetPeriodType;
  financialYearCode: string;
  month: string;
  periodStart: string;
  periodEnd: string;
  status: BudgetStatus;
}

const EMPTY_FORM: FormState = {
  name: '',
  budgetType: 'yearly',
  financialYearCode: '',
  month: currentMonthIso(),
  periodStart: '',
  periodEnd: '',
  status: 'draft',
};

export function BudgetFormPage() {
  const { id } = useParams<{ id: string }>();
  const budgetId = id ? Number(id) : null;
  const isEdit = budgetId != null && Number.isFinite(budgetId);
  const navigate = useNavigate();
  const currentBusiness = useBusinessStore((s) => s.currentBusiness);

  const config = useBudgetStore((s) => s.config);
  const categories = useBudgetStore((s) => s.categories);
  const currentBudget = useBudgetStore((s) => s.currentBudget);
  const currentCategories = useBudgetStore((s) => s.currentCategories);
  const currentLines = useBudgetStore((s) => s.currentLines);
  const currentBalances = useBudgetStore((s) => s.currentBalances);
  const saving = useBudgetStore((s) => s.saving);
  const loading = useBudgetStore((s) => s.loading);
  const fetchConfig = useBudgetStore((s) => s.fetchConfig);
  const fetchCategories = useBudgetStore((s) => s.fetchCategories);
  const fetchFull = useBudgetStore((s) => s.fetchFull);
  const createBudget = useBudgetStore((s) => s.createBudget);
  const updateBudget = useBudgetStore((s) => s.updateBudget);
  const saveLines = useBudgetStore((s) => s.saveLines);
  const saveBalances = useBudgetStore((s) => s.saveBalances);

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [values, setValues] = useState<BudgetGridValues>({});
  const [balances, setBalances] = useState<Array<{ name: string; balance: string }>>([]);
  const [ready, setReady] = useState(false);

  const displayCategories = useMemo(() => {
    const source = isEdit ? currentCategories : categories;
    return source.filter((category) => category.isActive);
  }, [isEdit, currentCategories, categories]);

  const months = useMemo(
    () => (form.periodStart && form.periodEnd ? monthsBetween(form.periodStart, form.periodEnd) : []),
    [form.periodStart, form.periodEnd],
  );

  useEffect(() => {
    if (!currentBusiness?.id) return;
    void (async () => {
      await fetchConfig();
      await fetchCategories();
    })();
  }, [currentBusiness?.id, fetchConfig, fetchCategories]);

  useEffect(() => {
    if (isEdit && budgetId != null) {
      void fetchFull(budgetId).catch(() => undefined);
    }
  }, [isEdit, budgetId, fetchFull]);

  useEffect(() => {
    setReady(false);
    setValues({});
    setBalances([]);
  }, [budgetId]);

  // Default the create form to the current financial year once config lands.
  useEffect(() => {
    if (isEdit || ready || !config) return;
    const firstYear = config.financialYears[0];
    if (!firstYear) return;
    setForm({
      ...EMPTY_FORM,
      financialYearCode: firstYear.code,
      periodStart: firstYear.startsOn,
      periodEnd: firstYear.endsOn,
    });
    setReady(true);
  }, [config, isEdit, ready]);

  // Populate the edit form from the loaded budget and lines.
  useEffect(() => {
    if (!isEdit || !currentBudget || currentBudget.id !== budgetId || ready || !config) return;
    const matchingYear = config.financialYears.find(
      (year) =>
        year.startsOn === currentBudget.periodStart && year.endsOn === currentBudget.periodEnd,
    );
    setForm({
      name: currentBudget.name,
      budgetType: budgetPeriodType(currentBudget.periodStart, currentBudget.periodEnd),
      financialYearCode: matchingYear?.code ?? '',
      month: currentBudget.periodStart.slice(0, 7),
      periodStart: currentBudget.periodStart,
      periodEnd: currentBudget.periodEnd,
      status: currentBudget.status,
    });
    const nextValues: BudgetGridValues = {};
    for (const line of currentLines) {
      const categoryId = String(line.categoryId);
      nextValues[categoryId] = nextValues[categoryId] ?? {};
      nextValues[categoryId][line.periodMonth] = String(Number(line.amount));
    }
    setValues(nextValues);
    setBalances(
      currentBalances.map((balance) => ({
        name: balance.name,
        balance: String(Number(balance.balance)),
      })),
    );
    setReady(true);
  }, [isEdit, currentBudget, currentLines, currentBalances, budgetId, ready, config]);

  function selectFinancialYear(code: string) {
    const year = config?.financialYears.find((item) => item.code === code);
    if (!year) return;
    setForm((current) => ({
      ...current,
      budgetType: 'yearly',
      financialYearCode: code,
      periodStart: year.startsOn,
      periodEnd: year.endsOn,
    }));
    setValues({});
  }

  function selectMonth(month: string) {
    if (!month) return;
    const range = monthRange(month);
    setForm((current) => ({
      ...current,
      budgetType: 'monthly',
      month,
      periodStart: range.start,
      periodEnd: range.end,
    }));
    setValues({});
  }

  function changeBudgetType(type: BudgetPeriodType) {
    if (type === form.budgetType) return;
    if (type === 'monthly') {
      selectMonth(form.month || currentMonthIso());
      return;
    }
    const year = config?.financialYears.find((item) => item.code === form.financialYearCode)
      ?? config?.financialYears[0];
    if (year) {
      selectFinancialYear(year.code);
    } else {
      setForm((current) => ({ ...current, budgetType: 'yearly' }));
    }
  }

  function changeValue(categoryId: number, month: string, value: string) {
    setValues((current) => ({
      ...current,
      [String(categoryId)]: {
        ...(current[String(categoryId)] ?? {}),
        [month]: value,
      },
    }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!form.name.trim()) {
      toast.error('Give the budget a name');
      return;
    }
    if (!form.periodStart || !form.periodEnd) {
      toast.error('Choose a financial year');
      return;
    }
    if (displayCategories.length === 0) {
      toast.error('Create at least one active budget category first');
      return;
    }

    const lines = displayCategories.flatMap((category) => {
      const categoryValues = values[String(category.id)] ?? {};
      return months
        .map((month) => {
          const raw = categoryValues[month];
          const amount = Number(raw ?? 0);
          if (!Number.isFinite(amount) || amount <= 0) return null;
          return { categoryId: category.id, periodMonth: month, amount };
        })
        .filter((line): line is { categoryId: number; periodMonth: string; amount: number } => line != null);
    });

    try {
      let savedId = budgetId;
      if (isEdit && savedId != null) {
        await updateBudget(savedId, {
          name: form.name.trim(),
          periodStart: form.periodStart,
          periodEnd: form.periodEnd,
          status: form.status,
        });
      } else {
        const created = await createBudget({
          name: form.name.trim(),
          periodStart: form.periodStart,
          periodEnd: form.periodEnd,
          status: form.status,
        });
        savedId = created.id;
      }
      if (savedId == null) throw new Error('Budget was not saved');
      await saveLines(savedId, lines);
      const balanceRows = balances
        .map((balance, index) => ({
          name: balance.name.trim(),
          balance: Number(balance.balance || 0),
          sortOrder: index,
        }))
        .filter((balance) => balance.name !== '' && Number.isFinite(balance.balance));
      await saveBalances(savedId, balanceRows);
      toast.success(isEdit ? 'Budget updated' : 'Budget created');
      navigate(`/app/budgeting/budgets/${savedId}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save the budget');
    }
  }

  const hasInactiveLines = isEdit
    ? currentLines.some(
        (line) => !currentCategories.some((category) => category.id === line.categoryId && category.isActive),
      )
    : false;

  if (isEdit && loading && !ready) {
    return <div className="text-sm text-slate-500 dark:text-slate-400">Loading budget…</div>;
  }

  return (
    <div className="space-y-3">
      <AppPageHeader
        title={
          isEdit
            ? 'Edit budget'
            : form.budgetType === 'monthly'
              ? 'New monthly budget'
              : 'New yearly budget'
        }
        subtitle={currentBusiness?.name}
        icon={<LuCalculator className="h-4 w-4 text-indigo-600 dark:text-indigo-300" />}
        showBackButton
        onBackClick={() => navigate(-1)}
      />

      <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
        <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800 md:grid-cols-2 lg:grid-cols-6">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300 lg:col-span-2">
            Name
            <input
              type="text"
              value={form.name}
              onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
              placeholder={
                form.budgetType === 'monthly'
                  ? 'e.g. February 2027 household budget'
                  : 'e.g. 2026/27 operating budget'
              }
              maxLength={255}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
              autoFocus
            />
          </label>

          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Budget type
            <select
              value={form.budgetType}
              onChange={(event) => changeBudgetType(event.target.value as BudgetPeriodType)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
            >
              <option value="yearly">Yearly</option>
              <option value="monthly">Monthly</option>
            </select>
          </label>

          {form.budgetType === 'monthly' ? (
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Month
              <input
                type="month"
                value={form.month}
                onChange={(event) => selectMonth(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
              />
            </label>
          ) : (
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Financial year
              <select
                value={form.financialYearCode}
                onChange={(event) => selectFinancialYear(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
              >
                {form.financialYearCode === '' ? (
                  <option value="">
                    {form.periodStart} – {form.periodEnd}
                  </option>
                ) : null}
                {(config?.financialYears ?? []).map((year) => (
                  <option key={year.code} value={year.code}>
                    {year.startsOn} – {year.endsOn}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Status
            <select
              value={form.status}
              onChange={(event) =>
                setForm((current) => ({ ...current, status: event.target.value as BudgetStatus }))
              }
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
            >
              {(Object.keys(BUDGET_STATUS_LABELS) as BudgetStatus[]).map((status) => (
                <option key={status} value={status}>
                  {BUDGET_STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </label>

          <div className="text-xs text-slate-600 dark:text-slate-400">
            <div className="font-medium text-slate-700 dark:text-slate-300">Basis</div>
            <div className="mt-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-600 dark:bg-slate-900">
              Accrual · {config?.defaultCurrency ?? 'ZAR'}
            </div>
            <div className="mt-1">
              VAT basis: {config?.vatRegistered ? 'ex VAT (VAT registered)' : 'VAT-inclusive'}
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                Monthly amounts
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Enter the planned amount for each category and month. Leave blank or zero to omit a
                line.
              </p>
            </div>
            <Link
              to="/app/budgeting/categories"
              className="text-xs font-medium text-indigo-600 no-underline hover:text-indigo-500 dark:text-indigo-400"
            >
              Manage categories
            </Link>
          </div>

          {hasInactiveLines ? (
            <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              This budget has lines for inactive categories. They will be removed when you save.
            </p>
          ) : null}

          <div className="mt-3">
            <BudgetMonthGrid
              categories={displayCategories}
              months={months}
              values={values}
              onChange={changeValue}
              disabled={saving}
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                Debt balances
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Snapshot of outstanding balances (for example, the sheet&apos;s Dept Balance
                section). These are shown alongside the budget but are not counted as monthly
                income or expenses.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBalances((current) => [...current, { name: '', balance: '' }])}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <LuPlus className="h-3.5 w-3.5" /> Add balance
            </button>
          </div>

          {balances.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              No debt balances added.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {balances.map((balance, index) => (
                <div
                  key={index}
                  className="grid gap-2 sm:grid-cols-[1fr_150px_auto]"
                >
                  <input
                    type="text"
                    value={balance.name}
                    onChange={(event) =>
                      setBalances((current) =>
                        current.map((row, rowIndex) =>
                          rowIndex === index ? { ...row, name: event.target.value } : row,
                        ),
                      )
                    }
                    placeholder="e.g. Mr Price"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
                  />
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={balance.balance}
                    onChange={(event) =>
                      setBalances((current) =>
                        current.map((row, rowIndex) =>
                          rowIndex === index ? { ...row, balance: event.target.value } : row,
                        ),
                      )
                    }
                    placeholder="0.00"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-right text-sm tabular-nums dark:border-slate-600 dark:bg-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setBalances((current) => current.filter((_, rowIndex) => rowIndex !== index))
                    }
                    disabled={saving}
                    className="rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/40"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => navigate(-1)}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <LuArrowLeft className="h-4 w-4" /> Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            {saving ? 'Saving…' : isEdit ? 'Save budget' : 'Create budget'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default BudgetFormPage;
