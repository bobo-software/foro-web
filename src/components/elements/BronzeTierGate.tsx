import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useSubscriptionLimits } from '@/hooks';

const FEATURE_COPY: Record<'Payroll' | 'Tax', string> = {
  Payroll:
    'Upgrade to Bronze or higher to manage employees, run payroll, and prepare EMP201, EMP501 and year-end submissions.',
  Tax: 'Upgrade to Bronze or higher to estimate business tax, track provisional payments and prepare tax returns.',
};

/**
 * Gates Bronze-and-higher modules (Payroll, Tax) behind the effective subscription tier.
 * Free businesses see an upgrade prompt instead of the feature.
 */
export function BronzeTierGate({
  feature,
  children,
}: {
  feature: 'Payroll' | 'Tax';
  children: ReactNode;
}) {
  const { tier } = useSubscriptionLimits();

  if (tier !== 'free') {
    return <>{children}</>;
  }

  return (
    <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-6 dark:border-indigo-900 dark:bg-indigo-950/40">
      <h2 className="text-sm font-semibold text-indigo-900 dark:text-indigo-100">
        {feature} is available from Bronze
      </h2>
      <p className="mt-1 text-sm text-indigo-800 dark:text-indigo-200">{FEATURE_COPY[feature]}</p>
      <Link
        to="/app/billing"
        className="mt-3 inline-flex rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white no-underline hover:bg-indigo-500"
      >
        View plans
      </Link>
    </div>
  );
}

export default BronzeTierGate;
