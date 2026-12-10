import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BudgetMonthGrid } from './BudgetMonthGrid';
import type { BudgetCategory } from '@/types/budget';

const categories: BudgetCategory[] = [
  {
    id: 1,
    businessId: 10,
    name: 'Sales',
    kind: 'income',
    section: 'income',
    source: 'sales',
    sourceKey: '',
    sortOrder: 0,
    isActive: true,
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 2,
    businessId: 10,
    name: 'Fuel',
    kind: 'expense',
    section: 'expense',
    source: 'expense_category',
    sourceKey: 'fuel',
    sortOrder: 30,
    isActive: true,
    createdAt: '',
    updatedAt: '',
  },
];

describe('BudgetMonthGrid', () => {
  it('renders categories, months and current values', () => {
    render(
      <BudgetMonthGrid
        categories={categories}
        months={['2026-03', '2026-04']}
        values={{ '1': { '2026-03': '1000' }, '2': { '2026-04': '200' } }}
        onChange={vi.fn()}
      />,
    );

    expect(screen.getByText('Sales')).toBeInTheDocument();
    expect(screen.getByText('Fuel')).toBeInTheDocument();
    expect(screen.getByLabelText('Sales Mar 2026')).toHaveValue(1000);
    expect(screen.getByLabelText('Fuel Apr 2026')).toHaveValue(200);
  });

  it('reports edits and fills a row from the first month', () => {
    const onChange = vi.fn();
    render(
      <BudgetMonthGrid
        categories={categories}
        months={['2026-03', '2026-04']}
        values={{ '1': { '2026-03': '1000' } }}
        onChange={onChange}
      />,
    );

    fireEvent.change(screen.getByLabelText('Sales Apr 2026'), { target: { value: '2500' } });
    expect(onChange).toHaveBeenCalledWith(1, '2026-04', '2500');

    fireEvent.click(screen.getAllByText('Fill')[0]);
    expect(onChange).toHaveBeenCalledWith(1, '2026-03', '1000');
    expect(onChange).toHaveBeenCalledWith(1, '2026-04', '1000');
  });
});
