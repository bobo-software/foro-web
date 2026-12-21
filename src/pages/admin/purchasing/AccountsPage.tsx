import { useEffect } from 'react';
import { useLocation, useMatch, useNavigate, useSearchParams } from 'react-router-dom';
import AppPageHeader from '@/components/elements/AppPageHeader';
import { PageTabs } from '@/components/elements/PageTabs';
import { useAccountStore } from '@/stores/data/AccountStore';
import { AccountsTab } from './AccountsTab';
import { AccountDetailView } from './AccountDetailView';
import { AccountForm } from './AccountForm';
import { AccountPaymentsView } from './AccountPaymentsView';

export function AccountsPage() {
  const navigate = useNavigate();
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
      <AccountForm
        initialSupplierId={
          initialSupplierId != null && Number.isInteger(initialSupplierId) && initialSupplierId > 0
            ? initialSupplierId
            : null
        }
      />
    );
  } else if (accountId != null && editMatch) {
    content = account ? (
      <AccountForm account={account} />
    ) : (
      <p className="text-sm text-slate-500 dark:text-slate-400">
        {loading ? 'Loading account…' : 'Account not found.'}
      </p>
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

  const headerTitle = isNew
    ? 'Add account'
    : account?.name ?? (loading ? 'Loading account…' : accountId != null ? 'Account not found' : 'Accounts');
  const headerSubtitle = isNew
    ? 'Add a loan, credit card, store or supplier account'
    : paymentsMatch
      ? 'Payment history'
      : editMatch
        ? 'Edit account'
        : 'Account details';

  return (
    <div className="space-y-3">
      <AppPageHeader
        title={headerTitle}
        subtitle={headerSubtitle}
        showBackButton
        backButtonText="Back to expenses"
        onBackClick={() => navigate('/app/finance/expenses/accounts')}
        actions={
          account?.isArchived ? (
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-700 dark:text-slate-300">
              Archived
            </span>
          ) : undefined
        }
      />

      {tabs.length > 0 ? <PageTabs ariaLabel="Accounts sections" tabs={tabs} /> : null}

      {content}
    </div>
  );
}

export default AccountsPage;
