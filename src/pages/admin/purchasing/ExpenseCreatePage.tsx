import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ExpenseFormPage } from './ExpenseFormPage';
import { RecordExpensePage } from './RecordExpensePage';

type ExpenseCreateType = 'expense' | 'supplier_bill';

export function ExpenseCreatePage() {
  const [searchParams] = useSearchParams();
  const requestedType = searchParams.get('type');
  const supplierId = searchParams.get('supplier_id') ?? searchParams.get('supplierId');
  const accountId = searchParams.get('account_id');
  const initialType: ExpenseCreateType =
    requestedType === 'supplier_bill' ||
    (requestedType !== 'expense' && supplierId && !accountId)
      ? 'supplier_bill'
      : 'expense';
  const [type, setType] = useState<ExpenseCreateType>(initialType);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-800">
        <span className="px-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
          Expense type
        </span>
        <div className="inline-flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-600">
          <button
            type="button"
            onClick={() => setType('expense')}
            className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
              type === 'expense'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:text-slate-800 dark:text-slate-300 dark:hover:text-slate-100'
            }`}
          >
            Cash / card expense
          </button>
          <button
            type="button"
            onClick={() => setType('supplier_bill')}
            className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
              type === 'supplier_bill'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:text-slate-800 dark:text-slate-300 dark:hover:text-slate-100'
            }`}
          >
            Supplier bill
          </button>
        </div>
      </div>
      {type === 'supplier_bill' ? <RecordExpensePage /> : <ExpenseFormPage />}
    </div>
  );
}

export default ExpenseCreatePage;
