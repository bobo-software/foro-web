import { create } from 'zustand';
import accountService from '../../services/accountService';
import { useBusinessStore } from './BusinessStore';
import type {
  Account,
  AccountPayPlan,
  AccountTransaction,
  CreateAccountInput,
  UpdateAccountInput,
} from '../../types/account';

interface AccountState {
  accounts: Account[];
  loading: boolean;
  error: string | null;
  payPlan: AccountPayPlan[];
  payPlanMonth: string;
  payPlanAsOf: string;
  payPlanLoading: boolean;
  fetchAccounts: () => Promise<void>;
  fetchPayPlan: () => Promise<void>;
  createAccount: (input: Omit<CreateAccountInput, 'businessId'>) => Promise<Account>;
  updateAccount: (id: number, input: UpdateAccountInput) => Promise<Account>;
  deleteAccount: (id: number) => Promise<void>;
  getTransactions: (id: number) => Promise<AccountTransaction[]>;
}

function requiredBusinessId(): number {
  const businessId = useBusinessStore.getState().currentBusiness?.id;
  if (businessId == null) throw new Error('Select a business first');
  return businessId;
}

export const useAccountStore = create<AccountState>((set, get) => ({
  accounts: [],
  loading: false,
  error: null,
  payPlan: [],
  payPlanMonth: '',
  payPlanAsOf: '',
  payPlanLoading: false,

  fetchAccounts: async () => {
    const businessId = useBusinessStore.getState().currentBusiness?.id;
    if (businessId == null) {
      set({ accounts: [], loading: false, error: null });
      return;
    }
    set({ loading: true, error: null });
    try {
      const data = await accountService.findAll(businessId);
      set({ accounts: data, loading: false });
    } catch (err) {
      console.error('Failed to load accounts:', err);
      set({
        error: err instanceof Error ? err.message : 'Failed to load accounts',
        loading: false,
        accounts: [],
      });
    }
  },

  fetchPayPlan: async () => {
    const businessId = useBusinessStore.getState().currentBusiness?.id;
    if (businessId == null) {
      set({ payPlan: [], payPlanMonth: '', payPlanAsOf: '', payPlanLoading: false });
      return;
    }
    set({ payPlanLoading: true });
    try {
      const plan = await accountService.getPayPlan(businessId);
      set({
        payPlan: plan.accounts,
        payPlanMonth: plan.month,
        payPlanAsOf: plan.asOf,
        payPlanLoading: false,
      });
    } catch (err) {
      console.error('Failed to load account pay plan:', err);
      set({ payPlan: [], payPlanLoading: false });
    }
  },

  createAccount: async (input) => {
    const created = await accountService.create({ ...input, businessId: requiredBusinessId() });
    set({ accounts: [...get().accounts, created] });
    void get().fetchPayPlan();
    return created;
  },

  updateAccount: async (id, input) => {
    const updated = await accountService.update(id, input);
    set({ accounts: get().accounts.map((account) => (account.id === id ? updated : account)) });
    void get().fetchPayPlan();
    return updated;
  },

  deleteAccount: async (id) => {
    await accountService.delete(id);
    set({ accounts: get().accounts.filter((account) => account.id !== id) });
    void get().fetchPayPlan();
  },

  getTransactions: async (id) => accountService.getTransactions(id),
}));

export default useAccountStore;
