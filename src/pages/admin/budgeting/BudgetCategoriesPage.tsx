import { useEffect, useState, type FormEvent } from 'react';
import toast from 'react-hot-toast';
import { LuPlus } from 'react-icons/lu';
import { AppDataTable } from '@/components/elements/AppDataTable';
import { useBudgetStore } from '@/stores/data/BudgetStore';
import { useBusinessStore } from '@/stores/data/BusinessStore';
import type { BudgetCategory, BudgetCategorySection, BudgetCategorySource } from '@/types/budget';
import { categorySourceLabel } from '@/utils/budget';

const EXPENSE_CATEGORY_OPTIONS = ['fuel', 'travel', 'office', 'meals', 'utilities', 'other'] as const;

const SOURCE_OPTIONS: Array<{ value: BudgetCategorySource; label: string }> = [
  { value: 'sales', label: 'Sales invoices (net of credit notes)' },
  { value: 'bills', label: 'Supplier bills' },
  { value: 'expense_category', label: 'Cash/card expense category' },
  { value: 'payroll', label: 'Payroll' },
  { value: 'tax', label: 'Tax (no automatic actuals yet)' },
  { value: 'manual', label: 'Manual only' },
];

export function BudgetCategoriesPage() {
  const currentBusiness = useBusinessStore((s) => s.currentBusiness);
  const categories = useBudgetStore((s) => s.categories);
  const saving = useBudgetStore((s) => s.saving);
  const fetchCategories = useBudgetStore((s) => s.fetchCategories);
  const fetchConfig = useBudgetStore((s) => s.fetchConfig);
  const createCategory = useBudgetStore((s) => s.createCategory);
  const deactivateCategory = useBudgetStore((s) => s.deactivateCategory);

  const [name, setName] = useState('');
  const [section, setSection] = useState<BudgetCategorySection>('expense');
  const [source, setSource] = useState<BudgetCategorySource>('manual');
  const [sourceKey, setSourceKey] = useState<string>('fuel');
  const [sortOrder, setSortOrder] = useState('200');

  useEffect(() => {
    if (currentBusiness?.id) {
      void (async () => {
        await fetchConfig();
        await fetchCategories();
      })();
    }
  }, [currentBusiness?.id, fetchConfig, fetchCategories]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      toast.error('Give the category a name');
      return;
    }
    try {
      await createCategory({
        name: name.trim(),
        kind: section === 'income' ? 'income' : 'expense',
        section,
        source,
        sourceKey: source === 'expense_category' ? sourceKey : '',
        sortOrder: Number(sortOrder) || 0,
      });
      toast.success('Category added');
      setName('');
      setSection('expense');
      setSource('manual');
      setSourceKey('fuel');
      setSortOrder('200');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not add the category');
    }
  }

  async function handleDeactivate(category: BudgetCategory) {
    if (
      !window.confirm(
        `Deactivate “${category.name}”? Existing budget lines stay, but it will not appear in new budgets.`,
      )
    ) {
      return;
    }
    try {
      await deactivateCategory(category.id);
      toast.success('Category deactivated');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not deactivate the category');
    }
  }

  return (
    <div className="space-y-3">
      <form
        onSubmit={(event) => void handleSubmit(event)}
        className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800 md:grid-cols-2 lg:grid-cols-6"
      >
        <label className="text-xs font-medium text-slate-700 dark:text-slate-300 lg:col-span-2">
          New category
          <input
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="e.g. Marketing"
            maxLength={150}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
          />
        </label>
        <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
          Section
          <select
            value={section}
            onChange={(event) => {
              const next = event.target.value as BudgetCategorySection;
              setSection(next);
              if (next === 'income' && source !== 'sales' && source !== 'manual') {
                setSource('manual');
              }
              if (next !== 'income' && source === 'sales') {
                setSource('manual');
              }
            }}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
          >
            <option value="income">Income</option>
            <option value="expense">Expense</option>
            <option value="other_spend">Other spends</option>
          </select>
        </label>
        <label className="text-xs font-medium text-slate-700 dark:text-slate-300 lg:col-span-2">
          Actuals source
          <select
            value={source}
            onChange={(event) => setSource(event.target.value as BudgetCategorySource)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
          >
            {(section === 'income'
              ? SOURCE_OPTIONS.filter(
                  (option) => option.value === 'sales' || option.value === 'manual',
                )
              : SOURCE_OPTIONS.filter((option) => option.value !== 'sales')
            ).map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        {source === 'expense_category' ? (
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Expense category
            <select
              value={sourceKey}
              onChange={(event) => setSourceKey(event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
            >
              {EXPENSE_CATEGORY_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Sort order
            <input
              type="number"
              value={sortOrder}
              onChange={(event) => setSortOrder(event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
            />
          </label>
        )}
        <div className="flex items-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            <LuPlus className="h-4 w-4" /> Add
          </button>
        </div>
      </form>

      <AppDataTable<BudgetCategory>
        title="Budget categories"
        columns={[
          {
            id: 'name',
            header: 'Category',
            render: (category) => (
              <div>
                <div className="font-medium text-slate-800 dark:text-slate-100">{category.name}</div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  {categorySourceLabel(category)}
                </div>
              </div>
            ),
          },
          {
            id: 'section',
            header: 'Section',
            render: (category) =>
              category.section === 'income'
                ? 'Income'
                : category.section === 'other_spend'
                  ? 'Other spends'
                  : 'Expense',
          },
          {
            id: 'source',
            header: 'Source',
            render: (category) => (
              <span className="text-slate-600 dark:text-slate-300">{categorySourceLabel(category)}</span>
            ),
          },
          {
            id: 'active',
            header: 'Status',
            render: (category) => (
              <span
                className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium ${
                  category.isActive
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                    : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                {category.isActive ? 'Active' : 'Inactive'}
              </span>
            ),
          },
          {
            id: 'actions',
            header: '',
            align: 'right',
            render: (category) =>
              category.isActive ? (
                <button
                  type="button"
                  onClick={() => void handleDeactivate(category)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Deactivate
                </button>
              ) : null,
          },
        ]}
        data={categories}
        getRowKey={(category) => category.id}
        emptyMessage="No categories. Create one above."
        pageSize={20}
      />
    </div>
  );
}

export default BudgetCategoriesPage;
