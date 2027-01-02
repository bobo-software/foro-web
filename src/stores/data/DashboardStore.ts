import { create } from 'zustand';
import CompanyService from '../../services/companyService';
import InvoiceService from '../../services/invoiceService';
import QuotationService from '../../services/quotationService';
import ItemService from '../../services/itemService';
import BankingDetailsService from '../../services/bankingDetailsService';
import SuperadminDashboardService, {
  type ApplicationDashboardStats,
} from '../../services/superadminDashboardService';
import type { Invoice } from '../../types/invoice';
import type { AgedCurrencyTotal } from '../../types/agedReport';
import { effectiveInvoiceStatus } from '../../utils/invoiceLifecycle';
import { agedOverdueTotal, primaryCurrencyTotal } from '../../utils/agedReport';
import agedReportService from '../../services/agedReportService';

export interface DashboardStats {
  companies: number;
  invoices: number;
  quotations: number;
  items: number;
  businesses?: number;
  projects?: number;
  payments?: number;
  knownCompanies?: number;
}

export interface DashboardFinancials {
  totalBilled: number;
  totalPaid: number;
  outstanding: number;
  overdue: number;
}

interface DashboardState {
  stats: DashboardStats;
  financials: DashboardFinancials;
  recentInvoices: Invoice[];
  loading: boolean;
  error: string | null;
  hasBankingDetails: boolean;
  bankingLoading: boolean;
  loadSnapshot: (businessId: number | null | undefined) => Promise<void>;
  loadApplicationSnapshot: () => Promise<void>;
  loadBankingPresence: (userId: number | null | undefined) => Promise<void>;
}

function applicationStats(stats: ApplicationDashboardStats): DashboardStats {
  return {
    businesses: stats.businesses,
    companies: stats.companies,
    invoices: stats.invoices,
    quotations: stats.quotations,
    items: stats.items,
    projects: stats.projects,
    payments: stats.payments,
    knownCompanies: stats.knownCompanies,
  };
}

/**
 * Overall Statements financials (FORO-17). Outstanding/overdue come from the
 * same aged-receivables numbers the Owner cockpit and Aged report use, so the
 * cards never contradict the books after payments or credit notes. Total billed
 * is issued invoices less issued credit notes; total paid is the settled part of
 * that net billed amount. Without an aged section (e.g. request failed) it falls
 * back to the invoice-status calculation.
 */
export function computeFinancials(
  invoices: Invoice[],
  receivables?: AgedCurrencyTotal | null,
): DashboardFinancials {
  let billedCents = 0;
  let creditCents = 0;
  let legacyPaidCents = 0;
  let legacyOutstandingCents = 0;
  let legacyOverdueCents = 0;
  for (const inv of invoices) {
    if (inv.document_kind === 'proforma') continue;
    const status = effectiveInvoiceStatus(inv);
    if (status === 'draft' || status === 'cancelled') continue;
    const cents = Math.round(Number(inv.total || 0) * 100);
    if (inv.document_kind === 'credit_note') {
      creditCents += cents;
      continue;
    }
    billedCents += cents;
    if (status === 'paid') legacyPaidCents += cents;
    if (status === 'sent' || status === 'overdue') legacyOutstandingCents += cents;
    if (status === 'overdue') legacyOverdueCents += cents;
  }
  const netBilledCents = billedCents - creditCents;
  const totalBilled = Math.round(netBilledCents) / 100;
  if (!receivables) {
    return {
      totalBilled,
      totalPaid: Math.round(legacyPaidCents) / 100,
      outstanding: Math.round(legacyOutstandingCents) / 100,
      overdue: Math.round(legacyOverdueCents) / 100,
    };
  }
  const outstandingCents = Math.round(receivables.total * 100);
  const overdueCents = Math.round(agedOverdueTotal(receivables) * 100);
  return {
    totalBilled,
    totalPaid: Math.max(0, Math.round(netBilledCents - outstandingCents)) / 100,
    outstanding: outstandingCents / 100,
    overdue: overdueCents / 100,
  };
}

export const useDashboardStore = create<DashboardState>((set) => ({
  stats: { companies: 0, invoices: 0, quotations: 0, items: 0 },
  financials: { totalBilled: 0, totalPaid: 0, outstanding: 0, overdue: 0 },
  recentInvoices: [],
  loading: true,
  error: null,
  hasBankingDetails: false,
  // True until the first check so the "banking details missing" banner can't flash on mount.
  bankingLoading: true,

  loadSnapshot: async (businessId) => {
    set({ loading: true, error: null });
    try {
      const businessWhere = businessId != null ? { businessId } : undefined;
      const [allCompanies, allInvoices, allQuotations, allItems, agedReport] = await Promise.all([
        CompanyService.findAll({ where: businessWhere }),
        InvoiceService.findAll({ where: businessWhere, orderBy: 'issue_date', orderDirection: 'DESC' }),
        QuotationService.findAll({ where: businessWhere }),
        ItemService.findAll({ where: businessWhere }),
        businessId != null
          ? agedReportService.getReport(businessId).catch(() => null)
          : Promise.resolve(null),
      ]);
      set({
        stats: {
          companies: allCompanies.length,
          invoices: allInvoices.filter((inv) => inv.document_kind !== 'proforma').length,
          quotations: allQuotations.length,
          items: allItems.length,
        },
        financials: computeFinancials(
          allInvoices,
          agedReport ? primaryCurrencyTotal(agedReport.debtors) : null,
        ),
        recentInvoices: allInvoices.filter((inv) => inv.document_kind !== 'proforma').slice(0, 5),
        loading: false,
      });
    } catch (e) {
      set({
        error: e instanceof Error ? e.message : 'Failed to load dashboard',
        loading: false,
      });
    }
  },

  loadApplicationSnapshot: async () => {
    set({ loading: true, error: null });
    try {
      const snapshot = await SuperadminDashboardService.fetch();
      set({
        stats: applicationStats(snapshot.stats),
        financials: snapshot.financials,
        recentInvoices: snapshot.recentInvoices,
        loading: false,
      });
    } catch (e) {
      set({
        error: e instanceof Error ? e.message : 'Failed to load dashboard',
        loading: false,
      });
    }
  },

  loadBankingPresence: async (userId) => {
    if (!userId) {
      set({ hasBankingDetails: false, bankingLoading: false });
      return;
    }
    set({ bankingLoading: true });
    try {
      const rows = await BankingDetailsService.findByUserId(Number(userId));
      set({ hasBankingDetails: rows.length > 0, bankingLoading: false });
    } catch {
      set({ hasBankingDetails: false, bankingLoading: false });
    }
  },
}));
