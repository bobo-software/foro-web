import { useLocation } from 'react-router-dom';
import useAuthStore from '../../stores/data/AuthStore';
import type { AssistantQuickSurface } from '../../types/assistant';
import { AssistantAskCard } from './AssistantAskCard';
import { useActiveBusinessId } from './AssistantProvider';

/** Category list/overview routes that get a contextual quick-ask card at the bottom. */
const SURFACE_BY_PATH: Record<string, AssistantQuickSurface> = {
  '/app/companies': 'companies',
  '/app/documents/invoices': 'invoices',
  '/app/documents/quotations': 'quotations',
  '/app/documents/credit-notes': 'credit_notes',
  '/app/quotations': 'quotations',
  '/app/finance/summary': 'purchasing',
  '/app/documents/purchase-orders': 'purchase_orders',
  '/app/companies/suppliers': 'suppliers',
  '/app/finance/bills': 'bills',
  '/app/finance/expenses': 'expenses',
  '/app/finance/accounts': 'expenses',
  '/app/finance/payments': 'payments',
  '/app/items': 'stock',
  '/app/projects': 'projects',
  '/app/tasks': 'tasks',
  '/app/payroll/overview': 'payroll',
  '/app/tax/overview': 'tax',
  '/app/budgeting': 'budgeting',
};

/**
 * Renders the contextual read-only AI ask card under category pages. The
 * Dashboard renders its own card under the recent invoices section, and
 * detail/create/edit pages are intentionally excluded.
 */
export function PageAssistantAsk() {
  const { pathname } = useLocation();
  const businessId = useActiveBusinessId();
  const isSuperAdmin = useAuthStore((s) => s.sessionUser?.isSuperAdmin);

  const normalized = pathname.replace(/\/+$/, '') || '/';
  const surface = SURFACE_BY_PATH[normalized];
  if (!surface || businessId == null || isSuperAdmin) return null;

  return <AssistantAskCard businessId={businessId} surface={surface} className="mt-4" />;
}

export default PageAssistantAsk;
