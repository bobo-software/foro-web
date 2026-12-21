import { PaymentList } from '@/components/elements/PaymentList';

export function PaymentsPage() {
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
      <PaymentList />
    </div>
  );
}

export default PaymentsPage;
