import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useCanManagePayroll } from '@/hooks/useBusinessRole';
import { useBusinessStore } from '@/stores/data/BusinessStore';
import { LedgerReportsSection } from './LedgerReportsSection';
import { ChartOfAccountsSection } from './ChartOfAccountsSection';
import { JournalSection } from './JournalSection';
import { OpeningBalancesSection } from './OpeningBalancesSection';
import { PeriodsSection } from './PeriodsSection';
import { BankReconciliationSection } from './BankReconciliationSection';
import { FixedAssetsSection } from './FixedAssetsSection';
import { FxSection } from './FxSection';

type TabId = 'reports' | 'journal' | 'bank' | 'fixed-assets' | 'fx' | 'accounts' | 'opening' | 'periods';

const TABS: { id: TabId; label: string }[] = [
  { id: 'reports', label: 'Reports' },
  { id: 'journal', label: 'Journal' },
  { id: 'bank', label: 'Bank reconciliation' },
  { id: 'fixed-assets', label: 'Fixed assets' },
  { id: 'fx', label: 'FX & revaluation' },
  { id: 'accounts', label: 'Chart of accounts' },
  { id: 'opening', label: 'Opening balances' },
  { id: 'periods', label: 'Periods' },
];

export function AccountingPage() {
  const businessId = useBusinessStore((s) => s.currentBusiness?.id);
  const { canManage, isLoading } = useCanManagePayroll(businessId);
  const [searchParams] = useSearchParams();
  const initialTab = useMemo<TabId>(() => {
    const raw = searchParams.get('tab') as TabId | null;
    return raw && TABS.some((tab) => tab.id === raw) ? raw : 'reports';
  }, [searchParams]);
  const [activeTab, setActiveTab] = useState<TabId>(initialTab);

  if (businessId == null) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
        Select a business to view its books.
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
        Checking accounting access…
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div>
        <h1 className="text-xl font-semibold text-slate-800 dark:text-slate-100">Accounting</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Double-entry books posted automatically from invoices, payments, bills, expenses and
          manual journals. Reports sync the ledger before calculating.
        </p>
        {!canManage && (
          <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
            Read-only access: only a business owner or admin can change accounts, journals, opening
            balances or periods.
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 dark:border-slate-700">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`-mb-px border-b-2 px-3 py-1.5 text-xs font-medium transition-colors ${
              activeTab === tab.id
                ? 'border-indigo-600 text-indigo-700 dark:border-indigo-400 dark:text-indigo-300'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'reports' && <LedgerReportsSection businessId={businessId} />}
      {activeTab === 'journal' && <JournalSection businessId={businessId} canWrite={canManage} />}
      {activeTab === 'bank' && (
        <BankReconciliationSection businessId={businessId} canWrite={canManage} />
      )}
      {activeTab === 'fixed-assets' && (
        <FixedAssetsSection businessId={businessId} canWrite={canManage} />
      )}
      {activeTab === 'fx' && <FxSection businessId={businessId} canWrite={canManage} />}
      {activeTab === 'accounts' && (
        <ChartOfAccountsSection businessId={businessId} canWrite={canManage} />
      )}
      {activeTab === 'opening' && (
        <OpeningBalancesSection businessId={businessId} canWrite={canManage} />
      )}
      {activeTab === 'periods' && <PeriodsSection businessId={businessId} canWrite={canManage} />}
    </div>
  );
}

export default AccountingPage;
