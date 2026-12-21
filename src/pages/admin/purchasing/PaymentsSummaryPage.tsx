import { useEffect, useMemo, useState } from 'react';
import { ExpenseSummarySection } from '@/components/elements/ExpenseSummarySection';
import { useBillStore } from '@/stores/data/BillStore';
import { useBusinessStore } from '@/stores/data/BusinessStore';
import PaymentService from '@/services/paymentService';
import { BillPaymentService } from '@/services/billService';
import ExpenseService from '@/services/expenseService';
import type { BillPayment } from '@/types/purchase';
import type { Expense } from '@/types/expense';
import type { Payment } from '@/types/payment';
import { formatCurrency } from '@/utils/currency';
import { toCalendarDate } from '@/utils/recurrence';
import { FinanceAnalytics } from '../finance/FinanceAnalytics';

function sumByCurrency(rows: { currency?: string; total?: number }[]): Record<string, number> {
  const byCurrency: Record<string, number> = {};
  for (const row of rows) {
    const currency = row.currency || 'ZAR';
    byCurrency[currency] = (byCurrency[currency] ?? 0) + Number(row.total ?? 0);
  }
  return byCurrency;
}

function paymentTotals(rows: Payment[]): Record<string, number> {
  return sumByCurrency(
    rows.map((payment) => ({
      currency: payment.currency,
      total: Number(payment.amount) || 0,
    })),
  );
}

function monthKeyOf(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function paymentMonthKey(payment: Payment): string {
  return toCalendarDate(payment.date)?.slice(0, 7) ?? '';
}

function useFinanceSummaryData() {
  const businessId = useBusinessStore((s) => s.currentBusiness?.id);
  const bills = useBillStore((s) => s.bills);
  const billsLoading = useBillStore((s) => s.loading);
  const fetchBills = useBillStore((s) => s.fetchBills);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [paymentsLoading, setPaymentsLoading] = useState(true);
  const [billPayments, setBillPayments] = useState<BillPayment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [expensesLoading, setExpensesLoading] = useState(true);
  const [expensesError, setExpensesError] = useState<string | null>(null);
  const [cashflowLoading, setCashflowLoading] = useState(true);

  useEffect(() => {
    void fetchBills();
  }, [fetchBills, businessId]);

  useEffect(() => {
    let cancelled = false;
    setPaymentsLoading(true);
    PaymentService.findAll({
      where: businessId != null ? { business_id: businessId } : undefined,
      orderBy: 'date',
      orderDirection: 'DESC',
    })
      .then((data) => {
        if (!cancelled) setPayments(data);
      })
      .catch(() => {
        if (!cancelled) setPayments([]);
      })
      .finally(() => {
        if (!cancelled) setPaymentsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [businessId]);

  useEffect(() => {
    let cancelled = false;
    setCashflowLoading(true);
    setExpensesLoading(true);
    setExpensesError(null);
    const where = businessId != null ? { business_id: businessId } : undefined;
    Promise.all([
      BillPaymentService.findAll({ where }),
      ExpenseService.findAll({ where }),
    ])
      .then(([billPaymentRows, expenseRows]) => {
        if (cancelled) return;
        setBillPayments(billPaymentRows);
        setExpenses(expenseRows);
      })
      .catch((err) => {
        if (cancelled) return;
        setBillPayments([]);
        setExpenses([]);
        setExpensesError(err instanceof Error ? err.message : 'Failed to load expenses');
      })
      .finally(() => {
        if (!cancelled) {
          setCashflowLoading(false);
          setExpensesLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [businessId]);

  return {
    bills,
    billsLoading,
    payments,
    paymentsLoading,
    billPayments,
    expenses,
    expensesLoading,
    expensesError,
    cashflowLoading,
    loading: billsLoading || paymentsLoading || cashflowLoading,
  };
}

export function IncomeSummaryPage() {
  const {
    billsLoading,
    payments,
    paymentsLoading,
    billPayments,
    expenses,
    cashflowLoading,
  } = useFinanceSummaryData();

  const { thisMonthKey, lastMonthKey } = useMemo(() => {
    const now = new Date();
    return {
      thisMonthKey: monthKeyOf(now),
      lastMonthKey: monthKeyOf(new Date(now.getFullYear(), now.getMonth() - 1, 1)),
    };
  }, []);

  const receivedByCurrency = useMemo(() => paymentTotals(payments), [payments]);
  const thisMonthPayments = useMemo(
    () => payments.filter((payment) => paymentMonthKey(payment) === thisMonthKey),
    [payments, thisMonthKey],
  );
  const lastMonthPayments = useMemo(
    () => payments.filter((payment) => paymentMonthKey(payment) === lastMonthKey),
    [payments, lastMonthKey],
  );
  const thisMonthByCurrency = useMemo(
    () => paymentTotals(thisMonthPayments),
    [thisMonthPayments],
  );
  const lastMonthByCurrency = useMemo(
    () => paymentTotals(lastMonthPayments),
    [lastMonthPayments],
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <SummaryCard
          label="Payments received"
          tone="indigo"
          totals={receivedByCurrency}
          caption={`${payments.length} customer payment${payments.length === 1 ? '' : 's'}`}
          loading={paymentsLoading}
        />
        <SummaryCard
          label="This month"
          tone="emerald"
          totals={thisMonthByCurrency}
          caption={`${thisMonthPayments.length} payment${thisMonthPayments.length === 1 ? '' : 's'}`}
          loading={paymentsLoading}
        />
        <SummaryCard
          label="Last month"
          tone="amber"
          totals={lastMonthByCurrency}
          caption={`${lastMonthPayments.length} payment${lastMonthPayments.length === 1 ? '' : 's'}`}
          loading={paymentsLoading}
        />
      </div>

      <FinanceAnalytics
        payments={payments}
        billPayments={billPayments}
        expenses={expenses}
        loading={billsLoading || paymentsLoading || cashflowLoading}
        variant="income"
      />
    </div>
  );
}

export function ExpensesSummaryPage() {
  const {
    bills,
    billsLoading,
    payments,
    paymentsLoading,
    billPayments,
    expenses,
    expensesLoading,
    expensesError,
    cashflowLoading,
  } = useFinanceSummaryData();

  const paidBills = useMemo(() => bills.filter((bill) => bill.status === 'paid'), [bills]);
  const outstandingBills = useMemo(
    () => bills.filter((bill) => bill.status !== 'paid' && bill.status !== 'cancelled'),
    [bills],
  );
  const paidByCurrency = useMemo(() => sumByCurrency(paidBills), [paidBills]);
  const outstandingByCurrency = useMemo(() => sumByCurrency(outstandingBills), [outstandingBills]);
  const accountPayments = useMemo(
    () => expenses.filter((expense) => expense.account_id != null),
    [expenses],
  );
  const accountPaymentsByCurrency = useMemo(
    () =>
      sumByCurrency(
        accountPayments.map((expense) => ({
          currency: expense.currency,
          total: Number(expense.amount) || 0,
        })),
      ),
    [accountPayments],
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <SummaryCard
          label="Paid bills"
          tone="emerald"
          totals={paidByCurrency}
          caption={`${paidBills.length} paid bill${paidBills.length === 1 ? '' : 's'}`}
          loading={billsLoading}
        />
        <SummaryCard
          label="Outstanding bills"
          tone="red"
          totals={outstandingByCurrency}
          caption={`${outstandingBills.length} outstanding bill${outstandingBills.length === 1 ? '' : 's'}`}
          loading={billsLoading}
        />
        <SummaryCard
          label="Paid to accounts"
          tone="indigo"
          totals={accountPaymentsByCurrency}
          caption={`${accountPayments.length} account payment${accountPayments.length === 1 ? '' : 's'}`}
          loading={expensesLoading || cashflowLoading}
        />
      </div>

      <ExpenseSummarySection
        expenses={expenses}
        loading={expensesLoading || cashflowLoading}
        error={expensesError}
      />

      <FinanceAnalytics
        payments={payments}
        billPayments={billPayments}
        expenses={expenses}
        loading={billsLoading || paymentsLoading || cashflowLoading}
        variant="expenses"
      />
    </div>
  );
}

export function PaymentsSummaryPage() {
  const {
    bills,
    payments,
    paymentsLoading,
    billPayments,
    expenses,
    expensesLoading,
    expensesError,
    cashflowLoading,
    loading,
  } = useFinanceSummaryData();

  const paidBills = useMemo(() => bills.filter((bill) => bill.status === 'paid'), [bills]);
  const outstandingBills = useMemo(
    () => bills.filter((bill) => bill.status !== 'paid' && bill.status !== 'cancelled'),
    [bills],
  );
  const receivedByCurrency = useMemo(() => paymentTotals(payments), [payments]);
  const paidByCurrency = useMemo(() => sumByCurrency(paidBills), [paidBills]);
  const outstandingByCurrency = useMemo(() => sumByCurrency(outstandingBills), [outstandingBills]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <SummaryCard
          label="Payments received"
          tone="indigo"
          totals={receivedByCurrency}
          caption={`${payments.length} customer payment${payments.length === 1 ? '' : 's'}`}
          loading={paymentsLoading}
        />
        <SummaryCard
          label="Paid bills"
          tone="emerald"
          totals={paidByCurrency}
          caption={`${paidBills.length} paid bill${paidBills.length === 1 ? '' : 's'}`}
          loading={loading}
        />
        <SummaryCard
          label="Outstanding bills"
          tone="red"
          totals={outstandingByCurrency}
          caption={`${outstandingBills.length} outstanding bill${outstandingBills.length === 1 ? '' : 's'}`}
          loading={loading}
        />
      </div>

      <FinanceAnalytics
        payments={payments}
        billPayments={billPayments}
        expenses={expenses}
        loading={loading}
      />

      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Expenses</h2>
        <ExpenseSummarySection
          expenses={expenses}
          loading={expensesLoading || cashflowLoading}
          error={expensesError}
        />
      </div>
    </div>
  );
}

function SummaryCard({
  label,
  tone,
  totals,
  caption,
  loading,
}: {
  label: string;
  tone: 'indigo' | 'amber' | 'emerald' | 'red';
  totals: Record<string, number>;
  caption: string;
  loading: boolean;
}) {
  const tones = {
    indigo: {
      box: 'bg-indigo-50/60 dark:bg-indigo-900/10 border-indigo-200/60 dark:border-indigo-800/40',
      label: 'text-indigo-600 dark:text-indigo-400',
      value: 'text-indigo-800 dark:text-indigo-200',
    },
    amber: {
      box: 'bg-amber-50/60 dark:bg-amber-900/10 border-amber-200/60 dark:border-amber-800/40',
      label: 'text-amber-600 dark:text-amber-400',
      value: 'text-amber-800 dark:text-amber-200',
    },
    emerald: {
      box: 'bg-emerald-50/60 dark:bg-emerald-900/10 border-emerald-200/60 dark:border-emerald-800/40',
      label: 'text-emerald-600 dark:text-emerald-400',
      value: 'text-emerald-800 dark:text-emerald-200',
    },
    red: {
      box: 'bg-red-50/60 dark:bg-red-900/10 border-red-200/60 dark:border-red-800/40',
      label: 'text-red-600 dark:text-red-400',
      value: 'text-red-800 dark:text-red-200',
    },
  }[tone];

  return (
    <div className={`p-3 rounded-lg border ${tones.box}`}>
      <p className={`text-xs font-medium mb-1 ${tones.label}`}>{label}</p>
      {loading ? (
        <span className="text-sm text-slate-400">Loading…</span>
      ) : Object.keys(totals).length === 0 ? (
        <span className="text-sm text-slate-400">—</span>
      ) : (
        Object.entries(totals).map(([currency, total]) => (
          <p key={currency} className={`text-sm font-semibold ${tones.value}`}>
            {formatCurrency(total, currency)}
          </p>
        ))
      )}
      <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">{caption}</p>
    </div>
  );
}

export default PaymentsSummaryPage;
