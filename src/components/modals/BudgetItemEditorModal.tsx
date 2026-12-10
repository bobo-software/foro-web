import { useEffect, useState } from 'react';
import { AppModal } from '@/components/modals/AppModal';
import type { BudgetCategorySection } from '@/types/budget';
import { monthLabel } from '@/utils/budget';

const SECTION_OPTIONS: Array<{ value: BudgetCategorySection; label: string }> = [
  { value: 'income', label: 'Income' },
  { value: 'expense', label: 'Expense' },
  { value: 'other_spend', label: 'Other spends' },
];

export interface BudgetItemSaveInput {
  name: string;
  section: BudgetCategorySection;
  amount: string;
}

interface BudgetItemEditorModalProps {
  isOpen: boolean;
  mode: 'new' | 'edit';
  categoryName?: string;
  section?: BudgetCategorySection;
  month: string;
  initialAmount?: string;
  saving: boolean;
  onClose: () => void;
  onSave: (input: BudgetItemSaveInput) => Promise<void>;
  onRemove?: () => Promise<void>;
}

export function BudgetItemEditorModal({
  isOpen,
  mode,
  categoryName = '',
  section: initialSection = 'expense',
  month,
  initialAmount = '',
  saving,
  onClose,
  onSave,
  onRemove,
}: BudgetItemEditorModalProps) {
  const [name, setName] = useState('');
  const [section, setSection] = useState<BudgetCategorySection>('expense');
  const [amount, setAmount] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setName(categoryName);
    setSection(initialSection);
    setAmount(initialAmount);
  }, [isOpen, mode, categoryName, initialSection, initialAmount]);

  async function handleSave() {
    await onSave({ name: name.trim(), section, amount });
  }

  const buttons = [
    ...(mode === 'edit' && onRemove
      ? [
          {
            label: 'Remove this month',
            variant: 'danger' as const,
            onClick: onRemove,
            disabled: saving,
          },
        ]
      : []),
    {
      label: 'Cancel',
      variant: 'secondary' as const,
      onClick: onClose,
      disabled: saving,
    },
    {
      label: mode === 'edit' ? 'Save amount' : 'Add item',
      variant: 'primary' as const,
      onClick: handleSave,
      loading: saving,
      loadingLabel: 'Saving…',
      disabled: saving || (mode === 'new' && name.trim() === ''),
    },
  ];

  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      title={mode === 'edit' ? `Edit ${categoryName}` : 'Add budget item'}
      subtitle={`${monthLabel(month)} monthly amount`}
      size="lg"
      buttons={buttons}
    >
      <div className="space-y-4">
        {mode === 'new' ? (
          <>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Name
              <input
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Rent or Intuitive"
                maxLength={150}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
                autoFocus
              />
            </label>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Section
              <select
                value={section}
                onChange={(event) => setSection(event.target.value as BudgetCategorySection)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
              >
                {SECTION_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </>
        ) : (
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-300">
            {SECTION_OPTIONS.find((option) => option.value === section)?.label ?? 'Expense'} ·
            manual item
          </div>
        )}

        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
          {monthLabel(month)} amount
          <input
            type="number"
            min="0"
            step="0.01"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            placeholder="0.00"
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-right text-sm tabular-nums dark:border-slate-600 dark:bg-slate-900"
            autoFocus={mode === 'edit'}
          />
          <span className="mt-1 block text-[11px] font-normal text-slate-500 dark:text-slate-400">
            Leave blank to remove this item from the month. A zero amount keeps it visible.
          </span>
        </label>
      </div>
    </AppModal>
  );
}

export default BudgetItemEditorModal;
