import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LuLandmark } from 'react-icons/lu';
import AppText from '@/components/text/AppText';
import { useBusinessStore } from '@/stores/data/BusinessStore';
import BankReconciliationService from '@/services/bankReconciliationService';
import type { BankReconciliationSummary } from '@/types/bankReconciliation';

/** Dashboard tile: bank reconciliation unreconciled statement lines. */
export function DashboardBankRecTile() {
  const businessId = useBusinessStore((s) => s.currentBusiness?.id);
  const [summary, setSummary] = useState<BankReconciliationSummary | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (businessId == null) {
      setSummary(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    BankReconciliationService.getSummary(businessId)
      .then((next) => {
        if (!cancelled) setSummary(next);
      })
      .catch(() => {
        if (!cancelled) setSummary(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [businessId]);

  if (businessId == null) return null;
  const unreconciled = summary?.unreconciledStatementCount ?? 0;
  const mapped = summary?.mappedAccounts ?? 0;

  return (
    <Link
      to="/app/accounting?tab=bank"
      className="block no-underline text-inherit bg-white dark:bg-slate-800 rounded-lg border border-slate-200/80 dark:border-slate-700 shadow-sm px-3 py-3 hover:border-slate-300 dark:hover:border-slate-600 transition-colors"
    >
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-1.5 rounded-md shrink-0 bg-violet-100 dark:bg-violet-900/40 text-violet-600 dark:text-violet-300 [&>svg]:w-4 [&>svg]:h-4">
            <LuLandmark />
          </div>
          <div className="min-w-0">
            <AppText variant="label" className="text-xs" text="Bank reconciliation" />
            <AppText variant="value" className="text-base leading-tight font-semibold">
              {loading && !summary
                ? '—'
                : mapped === 0
                  ? 'Not set up'
                  : unreconciled === 0
                    ? 'All reconciled'
                    : `${unreconciled} line${unreconciled === 1 ? '' : 's'} unreconciled`}
            </AppText>
            {summary && mapped > 0 && (
              <p className="text-[11px] text-slate-400 dark:text-slate-500">
                {mapped} mapped bank account{mapped === 1 ? '' : 's'}
                {summary.lastImport ? ` · last import ${String(summary.lastImport.createdAt ?? '').slice(0, 10)}` : ''}
              </p>
            )}
          </div>
        </div>
        <p className="ml-auto text-[11px] text-slate-400 dark:text-slate-500">
          Open reconciliation
        </p>
      </div>
    </Link>
  );
}

export default DashboardBankRecTile;
