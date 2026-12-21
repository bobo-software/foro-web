import { useLocation } from 'react-router-dom';
import { PageTabs } from '@/components/elements/PageTabs';
import { PaymentList } from '@/components/elements/PaymentList';
import { IncomeSummaryPage } from '@pages/admin/purchasing/PaymentsSummaryPage';

const INCOME_TABS = [
  { label: 'Summary', path: '/app/finance/payments/summary' },
  { label: 'Income', path: '/app/finance/payments' },
] as const;

export function PaymentsPage() {
  const location = useLocation();
  const isSummary = location.pathname.replace(/\/+$/, '') === '/app/finance/payments/summary';

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-sm font-semibold text-slate-800 dark:text-slate-100 leading-none">
          Income
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Customer payments received.
        </p>
      </div>

      <PageTabs
        ariaLabel="Income sections"
        tabs={INCOME_TABS.map((tab) => ({
          ...tab,
          isActive: location.pathname.replace(/\/+$/, '') === tab.path,
        }))}
      />

      {isSummary ? <IncomeSummaryPage /> : <PaymentList />}
    </div>
  );
}

export default PaymentsPage;
