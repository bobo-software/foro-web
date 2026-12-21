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
  const isNew = normalizedPath === '/app/finance/accounts/new';
  const editMatch = useMatch('/app/finance/accounts/:id/edit');
  const paymentsMatch = useMatch('/app/finance/accounts/:id/payments');
  const detailMatch = useMatch('/app/finance/accounts/:id');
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
          { label: 'Details', path: `/app/finance/accounts/${accountId}`, isActive: !editMatch && !paymentsMatch },
          {
            label: 'Payments',
            path: `/app/finance/accounts/${accountId}/payments`,
            isActive: Boolean(paymentsMatch),
          },
          { label: 'Edit', path: `/app/finance/accounts/${accountId}/edit`, isActive: Boolean(editMatch) },
        ]
      : [
          { label: 'Accounts', path: '/app/finance/accounts', isActive: !isNew },
          { label: 'Add account', path: '/app/finance/accounts/new', isActive: isNew },
        ];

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

  return (
    <div className="space-y-2">
      <div>
        <h1 className="text-sm font-semibold text-slate-800 dark:text-slate-100 leading-none">
          Accounts
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Debt, credit and supplier accounts, monthly payments and history.
        </p>
      </div>

      {accountId != null ? (
        <div>
          <Link
            to="/app/finance/accounts"
            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 no-underline hover:text-indigo-500 dark:text-indigo-400"
          >
            <LuArrowLeft className="h-3.5 w-3.5" /> All accounts
          </Link>
        </div>
      ) : null}

      <PageTabs ariaLabel="Accounts sections" tabs={tabs} />

      {content}
    </div>
  );
}

export default AccountsPage;
