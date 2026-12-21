import { useEffect } from 'react';
import { Link, useLocation, useMatch, useSearchParams } from 'react-router-dom';
import { LuArrowLeft } from 'react-icons/lu';
import { PageTabs } from '@/components/elements/PageTabs';
import { useAccountStore } from '@/stores/data/AccountStore';
import { AccountsTab } from './AccountsTab';
import { AccountDetailView } from './AccountDetailView';
import { AccountForm } from './AccountForm';
import { AccountPaymentsView } from './AccountPaymentsView';

export function AccountsPage() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const accounts = useAccountStore((s) => s.accounts);
  const loading = useAccountStore((s) => s.loading);
  const fetchAccounts = useAccountStore((s) => s.fetchAccounts);
  const fetchPayPlan = useAccountStore((s) => s.fetchPayPlan);

  const normalizedPath = location.pathname.replace(/\/+$/, '');
  const isNew = normalizedPath === '/app/finance/expenses/accounts/new';
  const editMatch = useMatch('/app/finance/expenses/accounts/:id/edit');
  const paymentsMatch = useMatch('/app/finance/expenses/accounts/:id/payments');
  const detailMatch = useMatch('/app/finance/expenses/accounts/:id');
  const idParam = editMatch?.params.id ?? paymentsMatch?.params.id ?? (isNew ? undefined : detailMatch?.params.id);
  const accountId = idParam != null ? Number(idParam) : null;

  useEffect(() => {
    void fetchAccounts();
    void fetchPayPlan();
  }, [fetchAccounts, fetchPayPlan]);

  const account = accountId != null ? accounts.find((item) => item.id === accountId) ?? null : null;

  const tabs =
    accountId != null
      ? [
          { label: 'Details', path: `/app/finance/expenses/accounts/${accountId}`, isActive: !editMatch && !paymentsMatch },
          {
            label: 'Payments',
            path: `/app/finance/expenses/accounts/${accountId}/payments`,
            isActive: Boolean(paymentsMatch),
          },
          { label: 'Edit', path: `/app/finance/expenses/accounts/${accountId}/edit`, isActive: Boolean(editMatch) },
        ]
      : [];

  const supplierParam = searchParams.get('supplier_id');
  const initialSupplierId = supplierParam ? Number(supplierParam) : null;

  let content: React.ReactNode;
  if (isNew) {
    content = (
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Add account</h2>
        <AccountForm
          initialSupplierId={
            initialSupplierId != null && Number.isInteger(initialSupplierId) && initialSupplierId > 0
              ? initialSupplierId
              : null
          }
        />
      </div>
    );
  } else if (accountId != null && editMatch) {
    content = (
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Edit account</h2>
        {account ? (
          <AccountForm account={account} />
        ) : (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {loading ? 'Loading account…' : 'Account not found.'}
          </p>
        )}
      </div>
    );
  } else if (accountId != null && paymentsMatch) {
    content = <AccountPaymentsView accountId={accountId} />;
  } else if (accountId != null) {
    content = <AccountDetailView accountId={accountId} />;
  } else {
    content = <AccountsTab />;
  }

  if (!isNew && accountId == null) {
    // List view lives inside Expenses → Accounts; no nested account tabs here.
    return <AccountsTab />;
  }

  return (
    <div className="space-y-2">
      <div>
        <Link
          to="/app/finance/expenses/accounts"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 no-underline shadow-sm transition-colors hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <LuArrowLeft className="h-3.5 w-3.5" /> Back to expenses
        </Link>
      </div>

      {tabs.length > 0 ? <PageTabs ariaLabel="Accounts sections" tabs={tabs} /> : null}

      {content}
    </div>
  );
}

export default AccountsPage;
