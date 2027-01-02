import { create } from 'zustand';
import agedReportService from '../../services/agedReportService';
import { useBusinessStore } from './BusinessStore';
import type { AgedReport } from '../../types/agedReport';
import type { AllocationAuditReport } from '../../types/allocationAudit';

interface AgedReportState {
  report: AgedReport | null;
  loading: boolean;
  error: string | null;
  audit: AllocationAuditReport | null;
  auditLoading: boolean;
  auditError: string | null;
  fetchReport: (asOf?: string) => Promise<void>;
  fetchAllocationAudit: () => Promise<void>;
}

let requestSeq = 0;
let auditRequestSeq = 0;

export const useAgedReportStore = create<AgedReportState>((set) => ({
  report: null,
  loading: false,
  error: null,
  audit: null,
  auditLoading: false,
  auditError: null,

  fetchReport: async (asOf) => {
    const businessId = useBusinessStore.getState().currentBusiness?.id;
    const requestId = ++requestSeq;
    if (businessId == null) {
      set({ report: null, loading: false, error: null });
      return;
    }
    set({ loading: true, error: null });
    try {
      const report = await agedReportService.getReport(businessId, asOf);
      if (requestId !== requestSeq) return;
      set({ report, loading: false });
    } catch (err) {
      if (requestId !== requestSeq) return;
      set({
        error: err instanceof Error ? err.message : 'Failed to load the aged report',
        loading: false,
      });
    }
  },

  fetchAllocationAudit: async () => {
    const businessId = useBusinessStore.getState().currentBusiness?.id;
    const requestId = ++auditRequestSeq;
    if (businessId == null) {
      set({ audit: null, auditLoading: false, auditError: null });
      return;
    }
    set({ auditLoading: true, auditError: null });
    try {
      const audit = await agedReportService.getAllocationAudit(businessId);
      if (requestId !== auditRequestSeq) return;
      set({ audit, auditLoading: false });
    } catch (err) {
      if (requestId !== auditRequestSeq) return;
      set({
        auditError: err instanceof Error ? err.message : 'Failed to load the allocation check',
        auditLoading: false,
      });
    }
  },
}));
