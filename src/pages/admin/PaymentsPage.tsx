import { useLocation } from 'react-router-dom';
import AppPageHeader from '@/components/elements/AppPageHeader';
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
      <AppPageHeader title="Income" subtitle="Customer payments received." />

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
